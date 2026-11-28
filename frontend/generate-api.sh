#!/bin/sh
# Regenerate the checked-in OpenAPI spec and Angular client.
#
# The backend disables /openapi.json unless ENABLE_API_DOCS=true, so start it
# with that flag first, for example:
#   cd backend && ENABLE_API_DOCS=true uv run uvicorn app.main:app --port 8000
set -eu

base_url="${RAGATOUL_API_URL:-http://localhost:8000}"
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

cd "$script_dir"

spec="openapi.json"
output="src/app/client"
tmp_spec="${spec}.tmp"

cleanup() {
  rm -f "$tmp_spec"
}
trap cleanup EXIT

echo "Fetching ${base_url}/openapi.json"
if ! curl -fsS "${base_url}/openapi.json" -o "$tmp_spec"; then
  echo "Could not fetch the OpenAPI spec from ${base_url}." >&2
  echo "Start the backend with ENABLE_API_DOCS=true and retry." >&2
  exit 1
fi

if ! grep -q '"paths"' "$tmp_spec" || ! grep -q '"openapi"' "$tmp_spec"; then
  echo "The downloaded file does not look like an OpenAPI document." >&2
  exit 1
fi

mv "$tmp_spec" "$spec"

# The generated client is machine-owned; remove it so endpoints that were
# deleted from the API do not leave stale services/models behind.
rm -rf "$output"

if command -v openapi >/dev/null 2>&1; then
  openapi --input "$spec" --output "$output"
else
  npx --yes openapi-typescript-codegen@0.29.0 \
    --input "$spec" \
    --output "$output" \
    --client fetch
fi

echo "Regenerated $spec and $output"
