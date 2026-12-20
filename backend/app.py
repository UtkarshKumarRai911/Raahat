import base64, json, mimetypes, os, re, time, hashlib
from pathlib import Path
from functools import lru_cache
import boto3
from botocore.config import Config
from aws_lambda_powertools import Logger
from dispatch import seed, expire, plan, priority, mutate, comparison, Conflict, require

logger = Logger(service="raahat")
table = os.environ.get("TABLE", "RaahatLocal")
local = os.environ.get("LOCAL_DB")
static = Path(__file__).parent / "static"


@lru_cache
def client():
    options = (
        dict(
            endpoint_url=local,
            aws_access_key_id="local",
            aws_secret_access_key="local",
            region_name="ap-south-1",
        )
        if local
        else {}
    )
    return boto3.client("dynamodb", config=Config(max_pool_connections=120), **options)


def get(key):
    return (
        client()
        .get_item(TableName=table, Key={"pk": {"S": key}}, ConsistentRead=True)
        .get("Item")
    )


def commit(key, s, rev, now, receipt=None):
    item = {
        "pk": {"S": key},
        "rev": {"N": str(rev + 1)},
        "data": {"S": json.dumps(s, ensure_ascii=False)},
        "ttl": {"N": str(now + 86400)},
    }
    put = dict(
        TableName=table, Item=item, ConditionExpression="attribute_not_exists(pk)"
    )
    if rev:
        put.update(
            ConditionExpression="rev = :r",
            ExpressionAttributeValues={":r": {"N": str(rev)}},
        )
    writes = [{"Put": put}]
    if receipt:
        writes.append(
            {
                "Put": dict(
                    TableName=table,
                    Item={"pk": {"S": receipt}, "ttl": item["ttl"]},
                    ConditionExpression="attribute_not_exists(pk)",
                )
            }
        )
    try:
        client().transact_write_items(TransactItems=writes)
        return True
    except client().exceptions.TransactionCanceledException:
        return False


def board(s, rev):
    return dict(
        **{**s, "shelters": [dict(p, priority=priority(p)) for p in s["shelters"]]},
        rev=rev,
        store="DynamoDB Local" if local else "Amazon DynamoDB",
    )


def run(key, b):
    op = b.get("op", "read")
    if not re.fullmatch("[a-f0-9]{32}", key):
        raise ValueError
    if op not in [
        "read",
        "plan",
        "need",
        "preview",
        "donate",
        "approve",
        "reset",
        "claim",
        "release",
        "collect",
        "deliver",
    ]:
        raise ValueError
    receipt = None
    if op not in ("read", "plan", "preview"):
        if not re.fullmatch("[a-f0-9]{32}", b["token"]):
            raise ValueError
        receipt = key + "#" + b["token"]
    for attempt in range(5):
        now = int(time.time())
        replay = receipt and get(receipt)
        row = get(key)
        if not row:
            if not commit(key, seed(now), 0, now):
                continue
            continue
        s = json.loads(row["data"]["S"])
        rev = int(row["rev"]["N"])
        if expire(s, now):
            commit(key, s, rev, now)
            continue
        if replay or op == "read":
            return board(s, rev)
        if op == "plan":
            # Each request owns a fresh, deserialized snapshot. Scenario stock
            # is used only for this read and can never reach commit().
            if "stock" in b:
                stock = b["stock"]
                if not isinstance(stock, dict) or set(stock) != {
                    h["id"] for h in s["hubs"]
                }:
                    raise ValueError
                for h in s["hubs"]:
                    value = stock[h["id"]]
                    if type(value) is not int or not 0 <= value <= 1000:
                        raise ValueError
                    h["stock"] = value
            rows = plan(s)
            return dict(rows=rows, rev=rev, **comparison(s, rows))
        if op == "claim":
            # Explicitly report a lost race rather than a generic stale board.
            require(
                any(t["id"] == b["id"] and t["phase"] == "Open" for t in s["trips"]),
                "Already claimed. Choose another open pickup.",
            )
        require(
            b["rev"] == rev, "The board changed. Review the latest version and retry."
        )
        if op == "preview":
            mutate(s, dict(b, op="need"), now)
            return board(s, rev)
        s = mutate(s, b, now)
        if commit(key, s, rev, now, receipt):
            logger.info(
                "Dispatch committed",
                extra={
                    "operation": op,
                    "revision": rev + 1,
                    "board": hashlib.sha256(key.encode()).hexdigest()[:8],
                },
            )
            return board(s, rev + 1)
    raise Conflict("Board busy. Refresh and try again.")


def serve(method, path, raw):
    if path == "/api":
        try:
            if method != "POST" or len(raw) > 4096:
                raise ValueError
            data = json.loads(raw)
            if not isinstance(data, dict):
                raise ValueError
            payload = run(data.pop("room"), data)
            status = 200
        except Conflict as e:
            logger.info("Dispatch conflict", extra={"reason": str(e)})
            status, payload = 409, {"error": str(e)}
        except (ValueError, TypeError, AssertionError, KeyError, AttributeError):
            status, payload = 400, {"error": "Invalid request"}
        except Exception:
            logger.exception("Dispatch error")
            status, payload = 503, {"error": "Database unavailable. Retry shortly."}
        return status, "application/json", json.dumps(payload).encode()
    filename = (static / (path.lstrip("/") or "index.html")).resolve()
    if (
        method != "GET"
        or not filename.is_relative_to(static.resolve())
        or not filename.is_file()
    ):
        return 404, "text/plain", b"Not found"
    return (
        200,
        mimetypes.guess_type(str(filename))[0] or "application/octet-stream",
        filename.read_bytes(),
    )


def headers(mime):
    return {
        "content-type": mime,
        "cache-control": "no-store"
        if mime in ("text/html", "application/json")
        else "public, max-age=86400",
        "referrer-policy": "no-referrer",
        "x-content-type-options": "nosniff",
    }


def handler(event, context):
    req = event["requestContext"]["http"]
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw)
    code, mime, data = serve(req["method"], event["rawPath"], raw)
    return dict(
        statusCode=code,
        headers=headers(mime),
        isBase64Encoded=True,
        body=base64.b64encode(data).decode(),
    )
