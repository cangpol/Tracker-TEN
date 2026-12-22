#!/bin/sh
# Hanya jalan saat database pertama kali dibuat. Aplikasi memakai pengguna "ten"
# yang bukan superuser (SECURITY.md bagian 10); "postgres" hanya untuk perawatan.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -v sandi="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE ten LOGIN PASSWORD :'sandi' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE partnership_ten OWNER ten;
REVOKE ALL ON DATABASE partnership_ten FROM PUBLIC;
SQL
