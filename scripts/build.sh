#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../frontend"
if node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
  npm ci --no-audit --no-fund
  npm run build
else
  npm exec --yes --package=node@22 -- npm ci --no-audit --no-fund
  npm exec --yes --package=node@22 -- npm run build
fi
