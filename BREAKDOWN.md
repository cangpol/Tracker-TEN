# BREAKDOWN.md — Spesifikasi Partnership TEN (kondisi kode saat ini)

Spesifikasi ini menggambarkan **apa yang diterapkan kode sekarang**. Alur usulan sampai TTD yang direncanakan (SOP) ada di `ATURAN_ALUR_SOP.md` dan `RENCANA_PERBAIKAN_SOP.md`; bila SOP diterapkan, bagian 2 dan 3 di sini diperbarui. Urutan prioritas: `SECURITY.md` > `BREAKDOWN.md` > `ATURAN.md` > `CLAUDE.md`.

## 1. Matriks hak akses (`server/akses.js`)

| Izin | admin_sistem | legal | pic | finance | direksi | viewer |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| lihat_kontrak | | ✔ | ✔ (divisinya) | ✔ | ✔ | ✔ |
| tambah_kontrak / ubah_kontrak | | ✔ | ✔ (sebelum Menunggu TTD) | | | |
| catat_perpanjangan (ajukan/tarik) | | ✔ | | | | |
| unggah_dokumen | | ✔ | ✔ | | | |
| buka_dokumen | | ✔ | ✔ | ✔ | ✔ | |
| arsip_dokumen | | ✔ | | | | |
| lihat_nilai | | ✔ | | ✔ | ✔ | |
| ubah_nilai | | ✔ | | | | |
| ekspor | | ✔ | ✔ | ✔ | ✔ | |
| kelola_master_bisnis, kelola_hari_libur | | ✔ | | | | |
| lihat_audit (log) | ✔ | ✔ | | | | |
| kelola_pengguna, kelola_divisi, dashboard_sistem | ✔ | | | | | |

Peran istimewa (butuh persetujuan Admin Sistem kedua): admin_sistem, legal, finance, direksi. MFA wajib untuk peran yang sama di produksi (lihat `SECURITY.md`).

## 2. Status dan transisi (`server/logika.js`, `server/akses.js`)

| Dari | Ke | Pelaku | Syarat |
|---|---|---|---|
| draft | review_legal | pic, legal | judul, jenis, counterparty, divisi, ruang lingkup terisi; ada dokumen draft |
| draft | dibatalkan | pic, legal | alasan |
| review_legal | draft | legal | alasan (dikembalikan) |
| review_legal | review_finance / persetujuan_direksi / menunggu_ttd | legal | tujuan ditentukan routing (bagian 3) |
| review_finance | review_legal | finance | alasan |
| review_finance | persetujuan_direksi / menunggu_ttd | finance | routing |
| persetujuan_direksi | menunggu_ttd / review_legal | direksi | alasan bila kembali |
| menunggu_ttd | aktif | legal | dokumen `final_ttd`, nomor, tanggal TTD/mulai/berakhir terisi |
| aktif | negosiasi_perpanjangan | pic, legal | |
| review_legal / review_finance / persetujuan_direksi | ditolak | pemegang tahap itu (bukan pembuat) | alasan; final, usulan baru = kontrak baru |
| review_legal / review_finance / persetujuan_direksi / menunggu_ttd | dibatalkan | pic, legal (pengusul menarik usulan) | alasan; bukan keputusan persetujuan |
| aktif | diputus | direksi | alasan |
| berakhir, diputus, dibatalkan, ditolak | arsip | legal | |

- `berakhir` hanya oleh job harian (kontrak `perpanjangan_otomatis` menunggu konfirmasi Legal). Negosiasi kembali ke aktif hanya lewat perpanjangan.
- Tahap persetujuan (review_legal/finance/direksi): pelaku **tidak boleh pembuat kontrak**. Aksi persetujuan, aktivasi, dan pemutusan butuh MFA segar.
- Pembaruan status memakai kunci optimistik (`WHERE status = lama`); tiap transisi menulis `riwayat_status` dan `persetujuan` (hanya tambah).

## 3. Routing persetujuan

- Finance wajib bila `nilai_kontrak > 0`.
- Direksi wajib bila `tingkat_risiko = tinggi` atau (`ambang_direksi > 0` dan nilai ≥ ambang). Ambang di tabel `pengaturan`, tidak di-hardcode.
- **Matriks kewenangan (DoA)** (`kewenangan`, diubah Direksi, tanpa hapus): aturan per jenis dokumen, risiko, rentang nilai yang **menambah** syarat Finance/Direksi. Tidak pernah mengurangi dua aturan di atas. Berlaku juga untuk perpanjangan.
- Urutan: Legal → Finance (bila) → Direksi (bila) → Menunggu TTD.

## 3a. Tata kelola persetujuan (`server/persetujuan.js`)

- **Penugasan:** Legal menugaskan penyetuju per tahap per kontrak (`penugasan`). Bila ada, hanya yang ditugaskan (dan penerima delegasinya hari itu) yang boleh memutuskan dan diberi notifikasi; bila tidak ada, semua pemegang peran.
- **Delegasi:** penyetuju melimpahkan ke rekan **seperan** pada rentang tanggal (maks 30 hari, tidak ke masa lalu, alasan wajib, MFA segar), dapat dicabut. Aksi tetap tercatat atas nama pelaksana.
- **Konflik kepentingan:** pernyataan pada tiap keputusan (`tanpa_konflik`, wajib bila `pengaturan.wajib_pernyataan_konflik = 1`, bawaan 1); atau menyatakan konflik (`pernyataan_konflik`, hanya-tambah) sehingga tidak boleh memutuskan kontrak itu dan penugasannya dicabut.
- **Satu orang satu tahap:** pemberi persetujuan tahap X tidak boleh memutuskan tahap lain pada kontrak yang sama.
- **Terikat versi naskah:** tiap persetujuan menyimpan `dokumen_id`/`dokumen_versi` draf terbaru. Dokumen draf/adendum baru, atau perubahan kolom pokok (nilai, mata uang, skema bayar, ruang lingkup, jenis dokumen, counterparty, risiko, jenis kontrak, serta tanggal mulai/berakhir yang sudah terisi) setelah ada persetujuan **membatalkan persetujuan**: kontrak kembali ke Review Legal, tercatat di riwayat dan audit.
- **Kedaluwarsa:** persetujuan terakhir lebih tua dari `persetujuan_kedaluwarsa_hari` (90, 0 = mati) → kembali ke Review Legal (job harian, pelaku sistem).
- **Eskalasi SLA:** tahap persetujuan melewati target, tingkat 1/2/3 pada `eskalasi_hari_kerja_terlambat` (1,3,5 hari kerja): pemegang tahap, + Legal, + Direksi. Satu notifikasi per tingkat (`eskalasi_sla`), tanpa nilai kontrak.

## 4. Perpanjangan (`server/perpanjangan.js`)

1. Legal mengajukan (`POST /kontrak/:id/perpanjangan`): kontrak aktif/negosiasi, tanggal baru > lama, **dokumen adendum baru** (diunggah setelah perpanjangan terakhir), tidak ada usulan menunggu, MFA segar.
2. Tahap = Finance (bila bernilai) lalu Direksi (aturan bagian 3). Tanpa tahap: berlaku langsung (tercatat).
3. Keputusan per tahap (`POST /usulan-perpanjangan/:id/keputusan`): peran sesuai tahap, bukan pengaju, bukan penyetuju tahap sebelumnya; tolak wajib alasan. Setelah tahap terakhir setuju: `tanggal_berakhir` diperbarui, `siklus_perpanjangan` naik (reminder dihitung ulang), baris `perpanjangan` menyimpan tanggal lama.
4. Kontrak berubah sejak diajukan → usulan otomatis `dibatalkan`.
5. Pengakhiran (`aktif → diputus`) belum berjenjang: tetap satu Direksi dengan alasan wajib (direncanakan di S7).

## 5. Masa berlaku dan reminder

- `sisa_hari = tanggal_berakhir − hari ini` (zona Asia/Jakarta). `tanggal_batas_notice = tanggal_berakhir − masa_pemberitahuan_hari`.
- Tingkat: > ambang kuning (180) hijau; 91–180 kuning; 1–90 oranye; ≤ 0 merah. Ambang di `pengaturan`.
- Reminder bawaan H-120/60/30/7 dari tanggal berakhir dan batas notice, penerima naik PIC → Legal → Direksi (`aturan_reminder`). Idempoten; email ringkasan harian tanpa nilai.
- SLA proses dalam hari kerja (Senin–Jumat di luar `hari_libur`), target dan pemetaan di `pengaturan` (`sla_target_hari`, `sla_status_kelompok`). Belum ada eskalasi otomatis.

## 6. Model data (migrasi `server/db.js`, hanya ditambah)

`divisi`, `pengguna` (+`mfa_rahasia`, `mfa_aktif`, `mfa_langkah`), `permintaan_peran`, `counterparty`, `kontrak` (+`siklus_perpanjangan`), `dokumen` (tautan, versi, soft delete), `riwayat_status`\*, `persetujuan`\*, `perpanjangan`, `usulan_perpanjangan`, `persetujuan_perpanjangan`\*, `aturan_reminder`, `pengiriman_notifikasi`, `notifikasi_app`, `audit_log`\*, `pengaturan`, `hari_libur`, `sesi`, `migrasi`. (\* = trigger hanya-tambah.)

Fase 1 menambah: `kewenangan`, `penugasan`, `delegasi`, `pernyataan_konflik`\*, `eskalasi_sla`; kolom `persetujuan.dokumen_id`, `dokumen_versi`, `tanpa_konflik`.

Belum ada: `jadwal_pembayaran`, `kewajiban_milestone`, tabel usulan/penugasan (rencana SOP).

## 7. API (`/api/v1`, JSON)

| Kelompok | Endpoint |
|---|---|
| Auth | `POST /auth/login`, `/auth/mfa/masuk`, `/auth/logout`, `/auth/ganti-sandi`; `GET /auth/saya`; `POST /auth/mfa/siapkan`, `/aktifkan`, `/verifikasi` |
| Kontrak | `GET/POST /kontrak`, `GET/PATCH /kontrak/:id`, `POST /kontrak/:id/transisi`, `/dokumen`, `/perpanjangan` |
| Perpanjangan | `POST /usulan-perpanjangan/:id/keputusan`, `/tarik` |
| Tata kelola | `GET/POST/PATCH /kewenangan`, `GET /kewenangan/simulasi`, `POST /kontrak/:id/penugasan`, `DELETE /penugasan/:id`, `POST /kontrak/:id/konflik`, `GET/POST/DELETE /delegasi` |
| Dokumen | `GET /dokumen/:id/buka` (redirect + audit), `DELETE /dokumen/:id` (arsip) |
| Ringkasan | `GET /dashboard`, `GET /laporan/ekspor` (CSV), `GET /master` |
| Notifikasi | `GET /notifikasi`, `POST /notifikasi/:id/baca`, `/baca-semua` |
| Master | `/divisi`, `/aturan-reminder`, `/pengaturan`, `/hari-libur` |
| Admin | `/pengguna` (+ `/:id/reset-sandi`, `/:id/reset-mfa`), `POST /permintaan-peran/:id/:keputusan`, `GET /audit-log`, `GET /admin/ringkasan` |
| Cron | `GET /api/cron/{berakhir,reminder,semua}` dengan `Authorization: Bearer $CRON_SECRET` |

Galat berformat `{ kode, pesan }`. Kode yang dipakai tampilan: `wajib_ganti_sandi`, `wajib_mfa`, `perlu_mfa_ulang`, `transisi_tidak_sah` (409), `konflik` (409), `dilarang` (403), `terlalu_banyak` (429), `asal_tidak_sah` (403).

## 8. Layar (`client/src/pages`)

Login (dua langkah bila MFA), Dashboard (per peran), Admin Dashboard, Daftar kontrak, Detail (info, alur status, dokumen, ubah status, perpanjangan, usulan perpanjangan, persetujuan, riwayat), Form kontrak, Notifikasi, Pengaturan, Pengguna, Audit log, Akun (sandi, MFA), Landing/demo.

## 9. Pengujian

`npm test` (Node test runner, PostgreSQL asli, skema sementara per berkas): `logika`, `api`, `pengguna`, `master`, `reminder`, `demo`, `keamanan`, `perpanjangan`. Perubahan aturan bisnis wajib disertai tes batas nilai.

## 3b. Fase 2: dokumen, penandatanganan, kepatuhan

- **Entitas dan nomor registrasi** `ENTITAS/JENIS/TAHUN/URUT`: terbit sekali saat Draft → Review Legal, urut per entitas per tahun.
- **Due diligence counterparty** (KYC, sanksi, dst., append-only): menahan maju dari Review Legal bila wajib dan belum lolos.
- **Penandatanganan**: penandatangan, dasar kewenangan, metode (basah/TTE), e-meterai, distribusi, arsip asli. Menahan Aktif. Integrasi API PSrE belum ada; yang dicatat adalah bukti transaksinya.
- **Berkas unggahan** (`POST /kontrak/:id/berkas`, maks 3 MB): jenis dicek dari isi, PDF aktif dan makro Office ditolak, SHA-256, enkripsi AES-256-GCM, uji keutuhan saat unduh, pemindaian clamd opsional (gagal tertutup), banding versi (teks, DOCX). Tautan tetap didukung.
- **Klausul**: register klausul standar, penilaian per kontrak (standar/deviasi/tidak ada, alasan wajib), skor risiko terstruktur sebagai saran (`server/risiko.js`), hanya untuk Legal/Finance/Direksi.
- **UU PDP**: klasifikasi dan penanda data pribadi per kontrak, legal hold (menahan pengarsipan), RoPA, permintaan subjek data (batas default 14 hari, `hak_subjek_batas_hari`), insiden (batas lapor 72 jam), laporan retensi (`retensi_kontrak_tahun`, tidak menghapus otomatis). Halaman Kepatuhan.

## 3c. Fase 3: skala, pelaporan, penjaminan

- **Impor CSV** (`POST /kontrak/impor`, Legal): pratinjau lalu simpan. Maks 500 baris, hasil selalu Draft, nilai kontrak tidak diimpor, baris galat dilaporkan per baris.
- **Laporan manajemen** (`GET /laporan/manajemen`): corong status, rata-rata lama per tahap persetujuan, per entitas, mitra teratas, kewajiban terlambat.
- **Tinjauan akses** (`GET /laporan/akses`): peran, MFA, login terakhir, penanda (belum pernah login, >90 hari, peran istimewa tanpa MFA).
- **Segel audit**: baris `audit_log` disegel berkelompok dengan hash berantai di `audit_segel` (append-only), dijalankan oleh job harian dan saat verifikasi (`GET /audit-log/verifikasi`). Baris lebih muda dari 1 menit belum disegel. Simpan salinan `hash_terakhir` di luar sistem (WORM) agar penyerang berhak DB tidak bisa menulis ulang seluruh rantai.
- **Pelaksanaan**: kewajiban/tonggak/laporan per kontrak aktif dan evaluasi mitra (skor 1–5 per periode, append-only).
