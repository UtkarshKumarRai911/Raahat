"""Read-only AWS SDK proof for a local simulation. No cloud credentials required."""

import sys, os, json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
os.environ["LOCAL_DB"] = "http://127.0.0.1:8765"
import app

key = input("Board URL from local preview: ").strip().split("#")[-1]
row = app.get(key)
if not row:
    raise SystemExit("No such local board")
data = json.loads(row["data"]["S"])
print("AWS SDK for Python (Boto3)  /  DynamoDB Local")
print("GetItem  ·  ConsistentRead=True  ·  Table", app.table)
print("Board revision", row["rev"]["N"])
print()
for change in reversed(data["events"][:6]):
    print("  +", change["text"])
