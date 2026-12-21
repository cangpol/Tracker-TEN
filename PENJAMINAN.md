# Penjaminan (Fase 4): bahan tinjauan independen

Dokumen ini **bukan** sertifikasi, hasil pentest, atau nasihat hukum. Isinya penilaian mandiri (self-assessment) dan paket bahan untuk pihak independen. Pentest, audit WCAG, dan gap assessment resmi harus dilakukan pihak yang berwenang.

## 1. Lingkup pentest independen

- **Target:** aplikasi web Partnership TEN (staging, bukan produksi) dengan data fiktif. API di `/api/v1`.
- **Akun uji:** satu per peran (admin_sistem, legal, pic, finance, direksi, viewer), MFA aktif untuk peran istimewa.
- **Fokus:** autentikasi + MFA + lockout; otorisasi per peran dan per divisi (IDOR pada `/kontrak/:id`, `/dokumen/:id/*`, `/kewajiban/:id`); matriks kewenangan dan SoD; unggah berkas (bypass tipe, zip bomb DOCX, PDF aktif); impor CSV (injeksi rumus, beban); CSRF/Origin; rate limit; sesi; kebocoran nilai kontrak ke peran tak berhak; audit log (keutuhan segel).
- **Di luar lingkup:** DoS volumetrik, rekayasa sosial, infrastruktur Vercel/PostgreSQL penyedia.
- **Aturan main:** data fiktif saja, jendela waktu disepakati, temuan dilaporkan privat, uji ulang setelah perbaikan.

## 2. Gap assessment ISO/IEC 27001:2022 (Annex A, penilaian mandiri)

| Kontrol | Status | Bukti / celah |
|---|---|---|
| A.5.15–5.18 Kontrol akses, identitas | Sebagian | RBAC per peran dan divisi, MFA TOTP, tinjauan akses `/laporan/akses`. Belum SSO. |
| A.5.23 Layanan cloud | Belum | Perlu penilaian penyedia (Vercel, DB) dan DPA. |
| A.5.28 Pengumpulan bukti | Sebagian | Audit log append-only + segel hash. Salinan WORM eksternal belum otomatis. |
| A.5.34 Privasi dan PII | Sebagian | Modul UU PDP, audit tanpa PII. DPO belum ditetapkan. |
| A.8.2 Hak akses istimewa | Ya | Four-eyes pemberian peran, step-up MFA. |
| A.8.5 Autentikasi aman | Sebagian | Scrypt, lockout per akun, MFA. Belum cek sandi bocor, belum reset sandi mandiri. |
| A.8.8 Kerentanan teknis | Sebagian | `npm audit` 0, CodeQL, Dependabot di CI. DAST dan pentest belum. |
| A.8.13 Backup | Sebagian | `scripts/cadangan.sh`, `scripts/uji-pulih.sh`. Jadwal produksi dan RTO/RPO belum ditetapkan. |
| A.8.15–8.16 Log dan pemantauan | Sebagian | Audit log ada. Alert dan observabilitas belum. |
| A.8.24 Kriptografi | Ya | AES-256-GCM berkas dan rahasia MFA. Prosedur rotasi kunci belum tertulis. |
| A.8.25–8.29 Pengembangan aman | Sebagian | Tes otomatis 113+, CI, CodeQL. Tinjauan keamanan manual per rilis belum rutin. |

## 3. Pemetaan UU PDP (27/2022), penilaian mandiri

| Kewajiban | Status |
|---|---|
| Pencatatan pemrosesan (RoPA) | Ada modul. Isi harus diisi pemilik proses. |
| Hak subjek data (batas waktu) | Ada pencatatan dan batas (default 14 hari, perlu dicek ke ketentuan yang berlaku). |
| Pemberitahuan kegagalan pelindungan (3x24 jam) | Ada pencatatan dan batas 72 jam. Alur pelaporan ke lembaga/otoritas dan subjek belum ada. |
| Retensi dan pemusnahan | Laporan retensi, legal hold. Pemusnahan terkendali belum ada (sengaja manual). |
| Penunjukan pejabat PDP (DPO) | Keputusan organisasi, belum ada. |
| DPIA | Belum ada templat. |

## 4. Tinjauan WCAG 2.1 AA (pemeriksaan kode, belum diuji dengan pembaca layar)

- Ada: label form, `role="alert"` untuk galat, fokus terlihat (`:focus-visible`), `prefers-reduced-motion`, tautan beranda berlabel.
- Celah: beberapa aksi di panel baru memakai `prompt()` (tidak ramah pembaca layar, tanpa validasi inline): `Fase2.jsx` (klausul, PDP), `Fase3.jsx` (kewajiban, evaluasi). Ganti dengan form. Kontras warna dan urutan fokus belum diukur. Tabel diff berkas hanya dibedakan warna latar selain tanda `+`/`−` (sudah ada tanda, cukup).
- Perlu: uji dengan NVDA/VoiceOver dan alat otomatis (axe) pada tiap halaman.

## 5. Daftar keputusan terbuka dari pemilik

Matriks DoA (jabatan dan batas nilai), penyedia TTE/PSrE dan e-meterai, SSO (Google/Entra), DPO dan kebijakan retensi, RTO/RPO dan jadwal backup produksi, kebijakan rotasi `BERKAS_KEY` dan `SESSION_SECRET`.

## 6. Sebelum go-live (centang)

- [ ] `BERKAS_KEY`, `SESSION_SECRET`, `MFA_KEY` terpisah dan tersimpan di pengelola rahasia
- [ ] `DEMO_MODE` mati; `CRON_SECRET` terisi
- [ ] `CLAMD_HOST` + `PINDAI_WAJIB=1`
- [ ] Backup terjadwal dan uji pulih tercatat; salinan `hash_terakhir` audit di luar sistem
- [ ] Pentest independen selesai, temuan kritis/tinggi ditutup
- [ ] Audit WCAG selesai; `prompt()` diganti form
- [ ] DPO ditunjuk; RoPA diisi; prosedur insiden diuji
