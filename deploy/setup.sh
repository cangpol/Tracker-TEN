#!/usr/bin/env bash
# Membuat .env berisi rahasia acak. Sekali saja; .env yang sudah ada tidak pernah ditimpa.
#   ./setup.sh admin@contoh.id
set -euo pipefail
cd "$(dirname "$0")"

email=${1:-}
[[ $email =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+$ ]] || { echo "Pakai: ./setup.sh EMAIL_ADMIN" >&2; exit 1; }
[ ! -e .env ] || { echo ".env sudah ada, tidak diubah." >&2; exit 1; }

umask 077
isi=$(<.env.example)
isi=${isi/$'\n'ADMIN_EMAIL=/$'\n'ADMIN_EMAIL=$email}
for k in POSTGRES_PASSWORD APP_DB_PASSWORD SESSION_SECRET MFA_KEY BERKAS_KEY; do
  acak=$(openssl rand -hex 32)
  isi=${isi/$'\n'$k=/$'\n'$k=$acak}
done
printf '%s\n' "$isi" > .env
echo ".env dibuat. Lanjut: ./update.sh"
