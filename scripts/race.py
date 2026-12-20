"""Run against an isolated demo board on the local HTTP server."""

import json, uuid, urllib.request, urllib.error, threading, concurrent.futures

room = uuid.uuid4().hex


def request(**args):
    body = json.dumps(dict(room=room, token=uuid.uuid4().hex, **args)).encode()
    r = urllib.request.Request(
        "http://127.0.0.1:3000/api", body, {"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(r, timeout=60) as result:
        return json.load(result)


if __name__ == "__main__":
    seed = request()
    initial = request(op="approve", rev=seed["rev"])
    job = next(t for t in initial["trips"] if t["phase"] == "Open")
    gate = threading.Barrier(100)

    def attempt(i):
        gate.wait()
        try:
            request(
                op="claim",
                rev=initial["rev"],
                id=job["id"],
                driver=seed["drivers"][2 + i % 6],
            )
            return True
        except urllib.error.HTTPError as e:
            assert e.code == 409 and "Already claimed" in json.load(e)["error"]
            return False

    with concurrent.futures.ThreadPoolExecutor(100) as pool:
        successes = sum(pool.map(attempt, range(100)))
    after = request()
    assert successes == 1 and after["rev"] == initial["rev"] + 1
    assert sum(t["phase"] == "Reserved" for t in after["trips"]) == 1
    assert initial["hubs"] == after["hubs"]
    assert [(t["id"], t["qty"]) for t in initial["trips"]] == [
        (t["id"], t["qty"]) for t in after["trips"]
    ]
    print(
        after["store"],
        "· 100 simultaneous attempts · 1 reservation · 99 conflicts · inventory conserved",
    )
