#!/usr/bin/env bash
# Creates a public synthetic demo in the active AWS account. AWS usage may cost money.
set -euo pipefail
cd "$(dirname "$0")/.."
region="${AWS_REGION:-${AWS_DEFAULT_REGION:-ap-southeast-2}}"
export SAM_CLI_TELEMETRY=0
if [[ "${1:-}" != "--package-only" ]]; then
  aws sts get-caller-identity --query Arn --output text
  sam --version
  echo "Deploying public demo in $region"
fi
bash scripts/build.sh
mkdir -p .aws-sam
stage=$(mktemp -d .aws-sam/build.XXXXXXXX)
python3 -m pip install --no-cache-dir --no-compile --target "$stage" \
  --platform manylinux2014_x86_64 --python-version 3.12 --only-binary=:all: -r backend/requirements.txt
cp backend/app.py backend/dispatch.py "$stage/"
cp -R backend/static "$stage/"
if [ -d .aws-sam/package ]; then mv .aws-sam/package "$stage.previous"; fi
mv "$stage" .aws-sam/package
if [[ "${1:-}" == "--package-only" ]]; then exit 0; fi
sam deploy --template-file template.yaml --stack-name raahat-demo --region "$region" \
  --capabilities CAPABILITY_IAM --resolve-s3 --no-confirm-changeset --no-fail-on-empty-changeset
url=$(aws cloudformation describe-stacks --stack-name raahat-demo --region "$region" --query "Stacks[0].Outputs[?OutputKey=='Demo'].OutputValue" --output text)
echo "Demo URL: $url"
curl -fsS --retry 3 "$url" >/dev/null
room=$(python3 -c 'import uuid;print(uuid.uuid4().hex)')
curl -fsS --retry 3 "${url}api" -H "Content-Type: application/json" -d "{\"room\":\"$room\"}" | python3 -c 'import json,sys; data=json.load(sys.stdin); assert data["store"]=="Amazon DynamoDB"; print("Live board verified on",data["store"])'
