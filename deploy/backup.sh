#!/usr/bin/env bash
# Daily database backup: ./deploy/backup.sh [/path/to/backups]  (keeps the newest 14)
set -euo pipefail
cd "$(dirname "$0")/.."
DEST="${1:-/var/backups/taali}"
mkdir -p "$DEST"
FILE="$DEST/taali-$(date +%Y%m%d-%H%M%S).sql.gz"
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.production \
  exec -T postgres pg_dump -U taali -d taali --no-owner | gzip > "$FILE"
chmod 600 "$FILE"
ls -1t "$DEST"/taali-*.sql.gz | tail -n +15 | xargs -r rm --
echo "Backup written: $FILE"
