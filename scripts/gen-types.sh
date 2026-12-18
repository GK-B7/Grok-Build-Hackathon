#!/usr/bin/env bash
# Regenerate the web client's API types from the running FastAPI app.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
npx --yes openapi-typescript http://localhost:8000/openapi.json -o "$root/frontend/lib/api-types.ts"
