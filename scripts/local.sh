#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
java -version
mkdir -p .local
if [ ! -f .local/DynamoDBLocal.jar ]; then
  curl -fsSL https://s3.us-west-2.amazonaws.com/dynamodb-local/dynamodb_local_latest.tar.gz -o .local/db.tgz
  tar xzf .local/db.tgz -C .local
fi
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
bash scripts/build.sh
exec .venv/bin/python run.py
