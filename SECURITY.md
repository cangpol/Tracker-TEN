# SECURITY.md — Keamanan Partnership TEN

Prioritas dokumen: `SECURITY.md` > `BREAKDOWN.md` > `ATURAN.md` > `CLAUDE.md`. Dokumen ini menjelaskan kontrol yang **ada di kode saat ini**, sisa risiko, dan checklist peluncuran. Jangan melemahkan kontrol demi kecepatan atau agar tes lolos.

## 1. Autentikasi

| Kontrol | Kondisi | Kode |
|---|---|---|
| Sandi | scrypt + garam acak, minimal 12 karakter, wajib ganti untuk sandi sementara | `server/sandi.js`, `server/app.js` |
| Anti-enumerasi akun | hash palsu agar waktu respons sama | `HASH_PALSU` |
| Batas percobaan | 10 gagal per IP dan **5 gagal per akun** per 15 menit (login dan MFA), dihitung dari `audit_log` sehingga berlaku lintas instance. Akun terkunci walau sandi benar. Email di log hanya sidik SHA-256 | `server/app.js` |
| MFA TOTP (RFC 6238) | Wajib untuk `admin_sistem`, `legal`, `finance`, `direksi` di produksi (`MFA_WAJIB=1` memaksa di lingkungan lain). Rahasia terenkripsi AES-256-GCM (`MFA_KEY`), kode tidak bisa dipakai ulang, toleransi ±30 detik | `server/mfa.js` |
| Step-up MFA | Aksi persetujuan (Review Legal/Finance/Direksi, Menunggu TTD), aktivasi, pemutusan, pengajuan dan keputusan perpanjangan butuh verifikasi MFA dalam 10 menit terakhir | `stepUp()` |
| Reset MFA | Hanya Admin Sistem **lain**, memutus sesi korban, tercatat `mfa_direset` | `POST /pengguna/:id/reset-mfa` |
| Sesi | disimpan di PostgreSQL, cookie `httpOnly`, `SameSite=Strict`, `Secure` di produksi, masa 8 jam, ID diganti saat login | `server/sesi.js` |
| Akun nonaktif / peran berubah | dimuat dari database tiap permintaan, langsung berlaku | `server/app.js` |

**Sisa risiko:** belum ada SSO/OIDC, belum ada kode pemulihan MFA (pemulihan lewat Admin Sistem lain; Admin Sistem tunggal tidak bisa dipulihkan lewat aplikasi, simpan akses database darurat), tidak ada timeout idle, tidak ada daftar sesi aktif. Admin Sistem yang juga dapat mereset sandi dan MFA akun lain adalah titik kepercayaan tinggi: batasi jumlahnya dan tinjau log `sandi_direset`/`mfa_direset`.

## 2. Otorisasi

- Semua aturan di `server/akses.js`; server memutuskan, tampilan hanya mengikuti.
- Admin Sistem tidak menjangkau data kontrak. PIC dibatasi ke divisinya (di luar cakupan = 404). Kolom nilai disaring di server untuk peran selain Legal, Finance, Direksi.
- Tabel transisi status di `server/logika.js`; pelaku diperiksa di `tolakPelaku` (penyetuju ≠ pembuat).
- Perpanjangan berjenjang (`server/perpanjangan.js`): Finance bila bernilai, Direksi bila risiko tinggi atau nilai ≥ ambang; penyetuju bukan pengaju dan bukan penyetuju tahap sebelumnya; adendum baru wajib; usulan basi dibatalkan.
- Tata kelola persetujuan (Fase 1): matriks kewenangan hanya diubah Direksi (MFA segar, tercatat sebelum→sesudah); penugasan/delegasi/konflik/satu-orang-satu-tahap/pengikatan versi/kedaluwarsa/eskalasi, lihat `BREAKDOWN.md` bagian 3a. Sisa risiko: Legal menugaskan penyetuju dan dapat mencabutnya; kuorum dua Direksi belum ada; pengaturan `wajib_pernyataan_konflik`, `persetujuan_kedaluwarsa_hari`, `eskalasi_hari_kerja_terlambat` baru dapat diubah lewat database (belum ada layar).
- Peran istimewa (Admin Sistem, Legal, Finance, Direksi) butuh persetujuan Admin Sistem kedua.

## 3. Perlindungan permintaan

- `helmet` + header CSP/anti-framing di `vercel.json`.
- **Pemeriksaan asal** untuk semua metode pengubah data: `Origin` harus sama dengan host, `Sec-Fetch-Site: cross-site` ditolak (`server/batas.js`), di samping `SameSite=Strict`.
- Batas laju per IP: 600/menit umum (`BATAS_LAJU`), 60/menit buka dokumen, 20/menit ekspor. **Per instance** (serverless = longgar). Batas ketat lintas instance membutuhkan penyimpanan bersama (Redis/WAF di depan).
- Badan JSON dibatasi 100 KB. Kueri selalu berparameter.
- Cron dijaga `CRON_SECRET` (perbandingan waktu-konstan); mati bila tidak diisi.

## 4. Dokumen

- Hanya tautan https tanpa kredensial, domain pada whitelist (`domain_tautan_diizinkan`). Pembukaan dokumen lewat server dan tercatat `dokumen_dibuka`; alamat asli tidak dikirim ke tampilan.
- **Belum ada** hash keutuhan, pemindaian malware, atau kontrol versi di sisi Drive. Gunakan folder Drive dengan hak akses ketat dan riwayat versi aktif.

## 5. Audit dan integritas data

- `audit_log`, `riwayat_status`, `persetujuan`, `persetujuan_perpanjangan` hanya bisa ditambah (trigger `tolak_ubah`). Tidak ada hapus permanen kontrak (soft delete).
- Yang dicatat: login/gagal/MFA, akses ditolak, perubahan status, perpanjangan (ajukan/putuskan/tarik/basi), dokumen, pengguna dan peran, ekspor.
- **Sisa risiko:** pemilik database atau superuser dapat menonaktifkan trigger. Belum ada rantai hash atau salinan log ke penyimpanan tak-ubah (WORM).
- Jangan menaruh nilai kontrak, klausul, sandi, atau kode MFA di log atau notifikasi (notifikasi tanpa nilai dan alasan).

## 6. Data pribadi

Kontrak memuat kontak dan identitas pihak ketiga (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi). **Belum diimplementasikan:** pencatatan pemrosesan, kebijakan retensi/penghapusan, prosedur hak subjek data, prosedur pemberitahuan insiden. Tetapkan penanggung jawab data pribadi sebelum data nyata masuk.

## 7. Cadangan dan pemulihan

- `scripts/cadangan.sh` membuat cadangan logis (`pg_dump`, format custom, izin 600).
- `scripts/uji-pulih.sh` memulihkan ke database sementara dan membandingkan jumlah baris tiap tabel. Hasil terakhir di lingkungan pengembangan: `PULIH OK: 19 tabel, jumlah baris sama` (dijalankan pada PostgreSQL 16 lokal, data demo fiktif).
- **Wajib sebelum produksi:** jadwal cadangan harian (atau point-in-time recovery dari penyedia database), salinan di lokasi terpisah, jalankan uji pulih tiap bulan dan catat hasil, tetapkan RPO/RTO. Enkripsi cadangan di penyimpanan.

## 8. Rantai pasok dan pengujian

- CI (`.github/workflows/ci.yml`): tes PostgreSQL asli, build, `npm audit --omit=dev` (gagal pada tingkat high). CodeQL (`security-extended`) mingguan dan pada tiap PR. Dependabot mingguan.
- Tes keamanan: `server/keamanan.test.js` (asal permintaan, batas per akun, TOTP, step-up, reset MFA), `server/pengguna.test.js`, `server/api.test.js` (hak akses per peran).
- **Belum ada:** DAST dan uji penetrasi independen.

## 9. Penggunaan AI

- Jangan memasukkan nilai kontrak, klausul, dokumen, NPWP, atau kredensial asli ke prompt, contoh, seed, atau tes. Data contoh selalu fiktif.
- Kode buatan AI ditinjau manusia sebelum digabung; perubahan akses, sesi, kripto, atau persetujuan wajib ditinjau dengan fokus keamanan dan didukung tes.

## 10. Checklist peluncuran

- [ ] `NODE_ENV=production`, `SESSION_SECRET` dan `MFA_KEY` acak panjang dan berbeda, `CRON_SECRET` terisi
- [ ] `DEMO_MODE` kosong (peringatan keras dicetak bila aktif di produksi)
- [ ] Admin Sistem pertama sudah mengganti sandi **dan** mengaktifkan MFA; minimal dua Admin Sistem agar reset MFA mungkin
- [ ] Semua pengguna Legal/Finance/Direksi sudah ber-MFA (`/admin/ringkasan` → `istimewa_tanpa_mfa` = 0)
- [ ] Koneksi database memakai TLS (`sslmode=require`), pengguna database hak minimum, bukan superuser
- [ ] Cadangan terjadwal dan uji pulih berhasil dalam 30 hari terakhir
- [ ] CI hijau, `npm audit` bersih, CodeQL tanpa temuan terbuka
- [ ] Domain tautan dokumen diatur sesuai Drive/SharePoint perusahaan
- [ ] Pemilik data pribadi ditetapkan dan kebijakan retensi tertulis
- [ ] Uji penetrasi atau tinjauan keamanan independen sebelum data nyata diimpor

## Berkas unggahan dan data pribadi (Fase 2)

- Isi berkas terenkripsi at-rest dengan `BERKAS_KEY`; cadangan database berisi berkas terenkripsi, jadi simpan kunci terpisah dari cadangan.
- Unduh selalu lewat server (`attachment`, `nosniff`, `no-store`), tercatat di audit log, dan gagal bila SHA-256 tidak cocok (`integritas_gagal`).
- Tanpa `CLAMD_HOST`, berkas berstatus `tidak_dipindai`. Untuk produksi, set `CLAMD_HOST` dan `PINDAI_WAJIB=1`.
- Audit log tidak memuat nama pemohon, ringkasan insiden, nama/nomor penandatangan.
