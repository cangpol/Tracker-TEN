#!/usr/bin/env bash
# Cadangan PostgreSQL (termasuk berkas unggahan, terenkripsi BERKAS_KEY), disimpan
# KEEP_DAYS hari (bawaan 14) di folder yang sama dengan situs lain di VPS.
#   crontab: 15 3 * * * /opt/upitra/Tracker-TEN/deploy/backup.sh >> /opt/upitra/backups/backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")"

BACKUP_DIR=${BACKUP_DIR:-/opt/upitra/backups}
KEEP_DAYS=${KEEP_DAYS:-14}

umask 077   # data kontrak: hanya pemilik
mkdir -p "$BACKUP_DIR/db"
out="$BACKUP_DIR/db/partnership-ten_$(date +%Y%m%d-%H%M%S).dump"

docker compose exec -T partnership-db pg_dump -U postgres -Fc partnership_ten > "$out.part"
mv "$out.part" "$out"
echo "[$(date -Is)] partnership-ten -> $out ($(du -h "$out" | cut -f1))"

find "$BACKUP_DIR/db" -type f -name 'partnership-ten_*' -mtime +"$KEEP_DAYS" -print -delete
