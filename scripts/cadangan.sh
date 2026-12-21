#!/bin/sh
# Cadangan logis PostgreSQL ke berkas terkompresi. Pakai: DATABASE_URL=... scripts/cadangan.sh [folder_tujuan]
# Jadwalkan harian (cron/penyedia database) dan simpan salinan di lokasi terpisah dari database. Berkas berisi data kontrak: perlakukan sebagai rahasia.
set -eu
: "${DATABASE_URL:?DATABASE_URL belum diatur}"
tujuan="${1:-./cadangan}"
mkdir -p "$tujuan"
berkas="$tujuan/ten-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --no-privileges --file="$berkas" "$DATABASE_URL"
chmod 600 "$berkas"
echo "Cadangan: $berkas"
