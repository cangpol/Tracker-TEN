#!/bin/sh
# Uji pemulihan: cadangkan database, pulihkan ke database sementara, bandingkan jumlah baris tiap tabel, lalu hapus database sementara.
# Pakai: DATABASE_URL=postgresql://user:sandi@host:5432/db scripts/uji-pulih.sh   (jalankan berkala, catat hasilnya)
# Butuh hak CREATEDB. Jangan arahkan ke produksi tanpa izin: pemulihan dilakukan ke database baru, produksi hanya dibaca.
set -eu
: "${DATABASE_URL:?DATABASE_URL belum diatur}"
sementara="ten_pulih_$$"
dasar="${DATABASE_URL%/*}"
berkas="$(mktemp)"
trap 'rm -f "$berkas"; psql "$DATABASE_URL" -qc "DROP DATABASE IF EXISTS $sementara" >/dev/null 2>&1 || true' EXIT

hitung() { psql "$1" -Atc "SELECT string_agg(relname || '=' || n, ',' ORDER BY relname) FROM (
  SELECT c.relname, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', n.nspname, c.relname), false, true, '')))[1]::text AS n
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND n.nspname = 'public') t"; }

pg_dump --format=custom --no-owner --no-privileges --file="$berkas" "$DATABASE_URL"
psql "$DATABASE_URL" -qc "CREATE DATABASE $sementara"
pg_restore --no-owner --no-privileges --dbname="$dasar/$sementara" "$berkas"
asli="$(hitung "$DATABASE_URL")"; pulih="$(hitung "$dasar/$sementara")"
if [ "$asli" = "$pulih" ] && [ -n "$asli" ]; then echo "PULIH OK: $(echo "$asli" | tr ',' '\n' | wc -l | tr -d ' ') tabel, jumlah baris sama."; else echo "PULIH GAGAL"; echo "asli : $asli"; echo "pulih: $pulih"; exit 1; fi
