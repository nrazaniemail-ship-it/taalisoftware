#!/usr/bin/env bash
set -euo pipefail

# Isolated Railway Sandbox only. Never targets a Railway environment deployment.
PROJECT_ID="653034a5-86f4-4c63-9e3b-94474a860536"
ENVIRONMENT_ID="467f2ec1-4ea3-4dfe-b3b0-8fb56bb367cf"
SOURCE_SANDBOX="598af8a9-aeb3-4aeb-9a81-88a7ff7eeb36"
PAGES_ORIGIN="https://nrazaniemail-ship-it.github.io"

command -v railway >/dev/null 2>&1 || { echo "ERROR: Railway CLI is not installed."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "ERROR: Node.js is required to generate the sandbox-only key."; exit 1; }

echo "== 1/3: Apply baseline migrations to the isolated public-preview Sandbox =="
railway sandbox exec \
  --id "$SOURCE_SANDBOX" \
  --project "$PROJECT_ID" \
  --environment "$ENVIRONMENT_ID" \
  -- sh -lc '
set -eu
API_CONTAINER="$(docker ps --format "{{.Names}}" | grep -E "(^|-)nejat-api-1$" | head -n 1)"
DB_CONTAINER="$(docker ps --format "{{.Names}}" | grep -E "(^|-)postgres-1$" | head -n 1)"
[ -n "$API_CONTAINER" ] || { echo "ERROR: API container not found."; exit 1; }
[ -n "$DB_CONTAINER" ] || { echo "ERROR: PostgreSQL container not found."; exit 1; }

docker exec "$API_CONTAINER" sh -lc "cd /app && /mise/installs/node/22.23.5/bin/node /app/packages/database/dist/migrate.js"
docker exec "$API_CONTAINER" sh -lc "cd /app && /mise/installs/node/22.23.5/bin/node /app/packages/database/dist/check.js"

COUNT="$(docker exec "$DB_CONTAINER" psql -U postgres -d railway -Atc "SELECT count(*) FROM taali.schema_migrations;")"
echo "SCHEMA_MIGRATION_COUNT=$COUNT"
[ "$COUNT" = "10" ] || { echo "ERROR: Expected 10 baseline migrations."; exit 1; }
docker exec "$DB_CONTAINER" psql -U postgres -d railway -P pager=off -c "SELECT version, description FROM taali.schema_migrations ORDER BY version;"
'

echo
echo "== 2/3: Create a separate fork with a fresh HMAC key and Pages CORS origin =="
umask 077
SECRET_FILE="$(mktemp "${TMPDIR:-/tmp}/nejat-native-auth-preview.XXXXXX")"
cleanup() {
  rm -f -- "$SECRET_FILE"
  unset NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET
}
trap cleanup EXIT HUP INT TERM

NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
{
  printf 'NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET=%s\n' "$NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET"
  printf 'CORS_ORIGINS=%s\n' "$PAGES_ORIGIN"
} > "$SECRET_FILE"
unset NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET

FORK_JSON="$(railway sandbox fork "$SOURCE_SANDBOX" \
  --project "$PROJECT_ID" \
  --environment "$ENVIRONMENT_ID" \
  --idle-timeout-minutes 60 \
  --env-file "$SECRET_FILE" \
  --json)"
printf '%s\n' "$FORK_JSON"

FORK_ID="$(printf '%s' "$FORK_JSON" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const x=JSON.parse(s);if(!x.id)process.exit(2);process.stdout.write(x.id)})")"

echo
echo "== 3/3: Verify the HMAC key is present without displaying its value =="
railway sandbox exec \
  --id "$FORK_ID" \
  --project "$PROJECT_ID" \
  --environment "$ENVIRONMENT_ID" \
  -- sh -lc '
if [ -n "${NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET:-}" ]; then
  echo "HMAC_SECRET_PRESENT"
else
  echo "HMAC_SECRET_MISSING"
  exit 1
fi
'
echo "FORK_SANDBOX_ID=$FORK_ID"
echo "Secret file removed on exit; secret value was never printed."
