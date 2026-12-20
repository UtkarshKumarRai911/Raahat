import os, json, base64, uuid, pytest

os.environ["LOCAL_DB"] = "http://127.0.0.1:8765"
import app


def invoke(body):
    event = {
        "requestContext": {"http": {"method": "POST"}},
        "rawPath": "/api",
        "body": json.dumps(body),
    }
    response = app.handler(event, None)
    return response["statusCode"], json.loads(base64.b64decode(response["body"]))


def test_invalid_request():
    assert invoke({"room": "invalid"})[0] == 400
    assert app.serve("GET", "/../app.py", b"")[0] == 404
    assert app.serve("GET", "/api", b"")[0] == 400


@pytest.mark.skipif(
    not os.environ.get("INTEGRATION"), reason="Start run.py and set INTEGRATION=1"
)
def test_atomicity():
    room = uuid.uuid4().hex
    _, s = invoke(dict(room=room))
    op = dict(
        room=room, token=uuid.uuid4().hex, rev=s["rev"], op="donate", qty=20, id="karol"
    )
    code, s = invoke(op)
    assert code == 200 and s["hubs"][0]["stock"] == 70
    assert invoke(op) == (code, s)
    assert invoke({**op, "token": uuid.uuid4().hex})[0] == 409
    assert invoke(dict(room=room)) == (code, s)
    _, preview = invoke(dict(op="preview", room=room, rev=s["rev"], id="gate", qty=5))
    assert preview["shelters"][0]["need"] == 5
    assert invoke(dict(room=room)) == (code, s)
