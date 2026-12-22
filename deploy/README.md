# Partnership TEN di VPS

Stack `partnership-ten`: `partnership-web` (Node, API + tampilan) dan `partnership-db`
(PostgreSQL 16 sendiri). HTTPS ditangani Caddy bersama di `cangpol/Website-Baru`
(`deploy/infra.yml`), yang meneruskan `PARTNERSHIPS_DOMAIN`
(bawaan `partnerships.raisokerjo.cloud`) ke stack ini.

Semua milik TEN ada di `/opt/ten`: kode di `/opt/ten/Tracker-TEN`, cadangan di
`/opt/ten/backups`. Yang dipakai bersama UPITRA hanya Caddy dan jaringan `upitra_web`.

## Pemasangan pertama

1. DNS `raisokerjo.cloud`: A record `partnerships` -> `202.155.136.95`.
   Periksa: `dig +short partnerships.raisokerjo.cloud`.
2. Aplikasi (ganti email dengan email Admin Sistem):
   ```bash
   sudo install -d -o "$USER" -g "$USER" /opt/ten
   mkdir -p /opt/ten/backups
   cd /opt/ten
   git clone https://github.com/cangpol/Tracker-TEN.git
   cd Tracker-TEN/deploy
   ./setup.sh admin@contoh.id
   ./update.sh
   ```
3. Caddy:
   ```bash
   cd /opt/upitra/Website-Baru && git pull --ff-only origin main
   cd deploy && docker compose -f infra.yml up -d caddy
   ```
4. Sandi admin sementara (dicetak sekali, saat akun dibuat):
   ```bash
   cd /opt/ten/Tracker-TEN/deploy
   docker compose logs partnership-web | grep -A2 "Admin Sistem dibuat"
   ```
   Masuk di `https://partnerships.raisokerjo.cloud`, ganti sandi, lalu aktifkan MFA
   dengan aplikasi autentikator. Buat Admin Sistem kedua: MFA hanya bisa direset oleh admin lain.
5. Simpan salinan `.env` di pengelola kata sandi, terpisah dari cadangan.
6. Cadangan harian (`crontab -e`):
   `15 3 * * * /opt/ten/Tracker-TEN/deploy/backup.sh >> /opt/ten/backups/backup.log 2>&1`

Job harian Vercel Cron tidak dipakai di sini: server menjalankannya sendiri tiap jam,
jadi `CRON_SECRET` sengaja kosong. Unggahan berstatus `tidak_dipindai` sampai `CLAMD_HOST` diisi.

## Pembaruan

`/opt/ten/Tracker-TEN/deploy/update.sh`: cadangkan, tarik `main`, build, mulai ulang.

## Perintah berguna (dari folder ini)

```bash
docker compose ps
docker compose logs -f partnership-web
docker compose up -d                 # setelah mengubah .env
```

Pulihkan cadangan (ganti TANGGAL):

```bash
docker compose stop partnership-web
docker compose exec -T partnership-db pg_restore -U postgres -d partnership_ten --clean --if-exists < /opt/ten/backups/db/partnership-ten_TANGGAL.dump
docker compose start partnership-web
```

Jangan jalankan `docker compose down -v`: database ikut terhapus.
