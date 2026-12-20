"""Local demo server. Use only with DynamoDB Local."""

from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import os, sys, time, subprocess, socket, pathlib
from urllib.parse import urlsplit

os.chdir(pathlib.Path(__file__).parent)
os.environ["LOCAL_DB"] = "http://127.0.0.1:8765"
sys.path.insert(0, "backend")
import app


class Request(BaseHTTPRequestHandler):
    def do_GET(self):
        n = int(self.headers.get("Content-Length", 0))
        if not 0 <= n <= 4096:
            return self.send_error(413)
        code, mime, data = app.serve(
            self.command, urlsplit(self.path).path, self.rfile.read(n)
        )
        self.send_response(code)
        for k, v in app.headers(mime).items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    do_POST = do_GET

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 256


if __name__ == "__main__":
    with subprocess.Popen(
        [
            "java",
            "-Djava.library.path=.local/DynamoDBLocal_lib",
            "-jar",
            ".local/DynamoDBLocal.jar",
            "-sharedDb",
            "-dbPath",
            ".local",
            "-port",
            "8765",
            "-disableTelemetry",
        ]
    ) as db:
        try:
            for _ in range(80):
                if db.poll() is not None:
                    raise RuntimeError("Local database could not start")
                try:
                    socket.create_connection(("127.0.0.1", 8765), timeout=0.2).close()
                    break
                except OSError:
                    time.sleep(0.15)
            d = app.client()
            if app.table not in d.list_tables()["TableNames"]:
                d.create_table(
                    TableName=app.table,
                    KeySchema=[dict(AttributeName="pk", KeyType="HASH")],
                    AttributeDefinitions=[dict(AttributeName="pk", AttributeType="S")],
                    BillingMode="PAY_PER_REQUEST",
                )
            print("Raahat on http://localhost:3000", flush=True)
            Server(
                ("0.0.0.0" if "--preview" in sys.argv else "127.0.0.1", 3000), Request
            ).serve_forever()
        finally:
            db.terminate()
