#!/usr/bin/env bash
# Cadangkan, tarik main terbaru, build, dan mulai ulang stack ini saja.
# Caddy dan situs lain tetap berjalan.
set -euo pipefail
cd "$(dirname "$0")"

# Pemasangan pertama belum punya database untuk dicadangkan.
if docker compose ps --status running -q partnership-db | grep -q .; then
  ./backup.sh
fi

git -C .. pull --ff-only origin main
docker compose build partnership-web
docker compose up -d --wait
docker image prune -f
docker compose ps -a
