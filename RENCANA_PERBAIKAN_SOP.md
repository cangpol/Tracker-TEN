# RENCANA_PERBAIKAN_SOP.md — Rencana Perbaikan Partnership TEN Sesuai SOP

Tujuan: menjadikan Partnership TEN tracker progres dokumen kerja sama dari **usulan unit sampai tanda tangan dan arsip**, sesuai SOP Partnership dan Formulir Usulan Kerja Sama, tanpa merusak modul pemantauan masa berlaku yang sudah berjalan.

Aturan rinci: [`ATURAN_ALUR_SOP.md`](ATURAN_ALUR_SOP.md). Prompt kerja: [`PROMPT_PERBAIKAN_SOP.md`](PROMPT_PERBAIKAN_SOP.md).

Status dokumen: **rencana**. Belum ada perubahan program.

---

## 1. Kondisi saat ini (ringkas)

| Aspek | Kondisi kode sekarang | Rujukan |
|---|---|---|
| Titik awal | `draft` kontrak oleh PIC, wajib sudah punya dokumen draft | `server/logika.js` `cekTransisi` |
| Urutan persetujuan | Legal → Finance (bila bernilai) → Direksi (bila risiko tinggi/nilai ≥ ambang) | `server/logika.js` `tujuanSetelahLegal` |
| Peran | admin_sistem, legal, pic, finance, direksi, viewer | `server/akses.js` |
| Penugasan | Tidak ada; notifikasi ke semua pengguna satu peran | `server/kontrak.js` `EFEK`, `server/notifikasi.js` |
| SLA | Tidak ada; hanya "menunggu N hari" di panel Finance | `server/kontrak.js` `panelFinance` |
| Reminder | Hanya masa berlaku dan notice kontrak | `server/jobs.js` |
| Penolakan | Tidak ada status ditolak | `server/logika.js` `TRANSISI` |
| Jenis permintaan | Tidak ada; perpanjangan = ganti tanggal oleh Legal | `server/kontrak.js` `/perpanjangan` |
| Data usulan | Hanya judul, ruang lingkup, counterparty (nama saja), nilai, tanggal | `server/db.js` migrasi 1 |
| Kekuatan | Tabel transisi di server, riwayat/persetujuan/audit hanya INSERT, four-eyes, isolasi divisi, reminder bertingkat, tes di PostgreSQL asli | — |

Kecocokan dengan SOP: dari 14 langkah, 2 cocok, 5 sebagian, 6 belum ada, 1 bertentangan.

---

## 2. Prinsip pelaksanaan

1. **Satu tahap = satu cabang = satu PR**, berurutan. Tiap tahap lulus tes sebelum tahap berikutnya.
2. **Pemantauan pasca-TTD tidak boleh rusak.** Tes `logika.test.js`, `reminder.test.js` yang ada harus tetap lulus kecuali butir yang memang diganti aturan baru, dengan alasan tertulis.
3. **Migrasi hanya ditambah**, tidak mengubah migrasi lama.
4. **Butir [TERBUKA] diputuskan dulu** (tahap S0) sebelum tahap yang bergantung padanya dikerjakan.
5. Data contoh dan tes memakai nama fiktif.

---

## 3. Tahapan

| Tahap | Isi | Bergantung pada | Butir SOP yang ditutup | Perkiraan ukuran |
|---|---|---|---|---|
| **S0** | Keputusan [TERBUKA] dan dokumen dasar | — | — | Tanpa kode |
| **S1** | Mesin SLA hari kerja + hari libur + antrean "menunggu saya" (status lama) | S0 butir hari kerja | P3 (sebagian), target waktu | Kecil–sedang |
| **S2** | Peran `partnership`, `atasan_unit`, flag `kepala`, tabel `penugasan` | S0 | Peran SOP bagian 2 | Sedang |
| **S3** | Model data: `usulan`, perluasan `counterparty`, `jenis_permintaan`, `kontrak_induk_id`, nomor registrasi, kategori dokumen baru, jenis MoA/Addendum, `siklus_persetujuan` | S2 | Formulir A–J, P6 | Sedang–besar |
| **S4** | Mesin status baru T01–T45 (termasuk konfirmasi draf, putaran negosiasi, konfirmasi final, persetujuan final), migrasi status lama, hapus syarat draf, status `ditolak`, kunci kolom pokok, jalur inventaris | S3 | A–F, 1–12, P1, P2, P7, P8 | Besar |
| **S5** | Layar: formulir usulan bertahap, seleksi, kajian, brief Legal, garis waktu tahap, tombol aksi | S4 | Formulir, tampilan | Besar |
| **S6** | Job eskalasi SLA tiga tingkat + ringkasan email | S1, S2, S4 | P3 | Sedang |
| **S7** | Berkas anak: addendum, perpanjangan, pengakhiran; reminder "segera perpanjang" membuka usulan perpanjangan | S4, S5 | SOP ruang lingkup b, tahap 1 | Sedang |
| **S8** | Dashboard dan laporan: corong usulan, kepatuhan SLA per kelompok, ekspor dengan nomor registrasi | S4, S6 | Pengendalian, pelaporan | Sedang |
| **S9** | Pelaksanaan dan pemantauan (Tahap IV): serah terima, PIC pelaksana, kewajiban/tonggak, laporan triwulanan, pengingat H-120 ke Partnership, keputusan lanjutan | S4, S7 | 13–17, P9, P10 | Sedang–besar |
| **S10** | Tinjauan keamanan, pembaruan README dan dokumen, uji regresi penuh | Semua | — | Kecil |

Urutan alternatif bila ingin hasil cepat terlihat: S0 → S1 → S2 → (pakai di alur lama) → S3 → S4 dan seterusnya. S1 dibuat berbasis konfigurasi per status sehingga tetap berlaku setelah S4.

---

## 4. Rincian per tahap

### S0. Keputusan dan dokumen dasar

- Jawab butir [TERBUKA] di bagian 6 dokumen ini. Catat jawabannya langsung di `ATURAN_ALUR_SOP.md` (ganti tanda [TERBUKA] dengan keputusan).
- `BREAKDOWN.md` dan `SECURITY.md` dirujuk `CLAUDE.md` dan `ATURAN.md` tetapi tidak ada di repositori. Tambahkan, atau ubah rujukan agar Claude tidak mencari berkas yang tidak ada.
- Dapatkan templat resmi Legal Brief Request.
- Selesai bila: tidak ada [TERBUKA] yang menghalangi S1–S4.

### S1. Mesin SLA

- `server/logika.js`: fungsi hari kerja (`tambahHariKerja`, `selisihHariKerja`) dan `hitungSla(riwayat, kelompok, target, libur, hari)`.
- Migrasi: tabel `hari_libur`, kunci `pengaturan` untuk target SLA per kelompok dan pemetaan status → kelompok.
- `server/kontrak.js`: bidang turunan SLA di daftar/detail; panel "menunggu saya" berurut keterlambatan.
- `client`: chip status SLA di daftar dan detail.
- Tes: batas Jumat/Senin, libur, tengah malam WIB, reset setelah pengembalian.
- Selesai bila: setiap kontrak dalam proses menampilkan tenggat dan status SLA.

### S2. Peran dan penugasan

- `server/akses.js`: peran baru, `ISTIMEWA`, `IZIN`, `terbatasDivisi` untuk `atasan_unit`.
- Migrasi: CHECK peran, kolom `pengguna.kepala`, tabel `penugasan` (trigger hanya INSERT).
- `server/pengguna.js` dan `client/src/pages/Pengguna.jsx`: kelola peran baru dan atasan.
- `server/notifikasi.js`: penerima = penugasan bila ada, peran bila belum.
- Akun demo fiktif untuk peran baru (`server/demo.js`).
- Tes: four-eyes peran istimewa, isolasi divisi `atasan_unit`.

### S3. Model data usulan

- Migrasi: tabel `usulan`, `legal_brief`; kolom `kontrak.nomor_registrasi`, `jenis_permintaan`, `kontrak_induk_id`, `siklus_persetujuan`, `jalur_lama`, `lokasi_arsip_asli`, `tanggal_distribusi_salinan`, `pengusul_id`; kolom `counterparty` baru; `persetujuan.siklus` dan tahap/keputusan baru; kategori dokumen dan jenis dokumen baru.
- Tabel master `entitas` (UPITRA, TEN, PCR) dan kolom `kontrak.entitas_id` (K6).
- Penomoran registrasi aman bersamaan (tabel penghitung per entitas per tahun + kunci baris).
- Validasi kolom wajib Formulir di server.
- Tes: penomoran bersamaan per entitas, validasi wajib, visibilitas `estimasi_nilai`.

### S4. Mesin status baru

- `server/logika.js`: `STATUS`, `TRANSISI`, `cekTransisi` sesuai T01–T45; hapus syarat draf; routing `review_finance` di tahap kajian; persetujuan pimpinan awal dan final selalu wajib.
- `server/akses.js`: `OLEH` sesuai kolom Pelaku; `tolakPelaku` four-eyes di semua titik keputusan; kunci kolom pokok setelah T13.
- `server/kontrak.js`: `EFEK` notifikasi baru, pencatatan `persetujuan` per tahap dan siklus, endpoint aksi konfirmasi (Unit, Partnership, Finance), putaran negosiasi, efek T17/T23/T31 menaikkan siklus.
- Migrasi data status lama (ATURAN_ALUR_SOP bagian 13) dan jalur inventaris.
- Tes: seluruh tabel transisi per peran, migrasi, regresi pemantauan.

### S5. Layar

- `client/src/pages/Form.jsx`: form bertahap A–H, simpan draf, ringkasan sebelum kirim.
- `client/src/pages/Detail.jsx`: tab Usulan (A–J), garis waktu tahap SOP, pemegang berkas, SLA, tab Brief Legal, tombol aksi sesuai `transisiTersedia`.
- `client/src/pages/Dashboard.jsx`: antrean per peran.
- Peringatan P4 dan P5.
- Tes: endpoint yang dipakai layar; uji manual alur penuh dengan akun demo.

### S6. Eskalasi

- `server/jobs.js`: `jalankanEskalasiSla` (idempoten, tabel `eskalasi_sla`), dipanggil dari cron pengingat 07:00 WIB yang sudah ada (`vercel.json` tidak perlu cron tambahan).
- Gabung ke ringkasan email harian.
- Tes: tidak ganda, tingkat naik, penerima benar.

### S7. Berkas anak

- Endpoint "ajukan addendum/perpanjangan/pengakhiran" dari detail kontrak aktif membuat usulan anak terisi dari induk.
- T39 menerapkan efek ke induk dalam satu transaksi.
- Pengakhiran dibuat Partnership di `kajian` dan lewat persetujuan awal (K18); perpanjangan dan perubahan lewat Formulir baru oleh Unit.
- Tombol "Ajukan perpanjangan" di tabel prioritas dashboard membuka usulan anak.
- Endpoint perpanjangan langsung dibatasi untuk konfirmasi auto-renew.
- Tes: tiga jenis efek, pembatalan anak mengembalikan induk.

### S8. Dashboard dan laporan

- Corong usulan per periode, kepatuhan SLA per kelompok dan per orang, daftar terlambat.
- Ekspor CSV memuat nomor registrasi, tahap, pemegang berkas, status SLA. Kolom nilai tetap mengikuti hak akses.
- Klasifikasi masa berlaku enam tingkat warna sesuai ATURAN bagian 17 (K8, K8b); filter per entitas (K6); kartu "segera berakhir" diganti "Masa Tenggang".

### S9. Pelaksanaan dan pemantauan (Tahap IV)

- Migrasi: tabel `serah_terima`, `kewajiban_milestone`, `laporan_berkala`; kategori dokumen `berita_serah_terima`; CHECK `aturan_reminder.peran_penerima` + `partnership` dan aturan bawaan H-120.
- Tugas serah terima otomatis saat aktif (SLA 5 hari kerja); konfirmasi terima oleh PIC pelaksana.
- Jadwal laporan triwulanan otomatis, pengingat dan eskalasi laporan terlambat, tinjauan Partnership, penanda sengketa ke Legal.
- Pengingat H-120 ke Partnership dengan pencatatan keputusan lanjutan.
- Tes: ATURAN_ALUR_SOP bagian 15 butir 10.

### S10. Penutup

- Prompt tinjauan keamanan (`PROMPT_PERBAIKAN_SOP.md` bagian E) atas seluruh perubahan.
- Perbarui `README.md` (peran, alur, "Belum ada"), `CLAUDE.md` bagian 5, dan `ATURAN.md` bagian 6.
- Laporan kesesuaian SOP akhir (prompt bagian F).

---

## 5. Matriks keterlacakan alur → tahap

| Langkah / pengendalian | Aturan | Tahap |
|---|---|---|
| A. Penjajakan, NDA | Bagian 8 (status NDA), 14 butir 7 | S3, S5 |
| B. Formulir A–H + atasan | T01–T04, bagian 8 | S2, S3, S4, S5 |
| C. Seleksi + nomor registrasi | T05–T07, bagian 3 | S3, S4 |
| D. Kajian + Finance | T08–T12 | S4 |
| E. Persetujuan pimpinan awal | T13–T15, bagian 10 | S4 |
| F. Konfirmasi mitra | T16–T18 | S4, S5 |
| 1–2. Legal Brief | T19, bagian 9 | S3, S4, S5 |
| 3. Cek kelengkapan | T20–T21 | S4 |
| 4. Analisis hukum | T22–T23 | S4 |
| 5. Susun/reviu draf | T24 | S4 |
| 6. Konfirmasi draf (Partnership + Unit) | T25–T26, bagian 10 butir 6 | S4, S5 |
| 7–8. Negosiasi dan revisi per putaran | T27–T31 | S4, S5 |
| 9–10. Finalisasi dan konfirmasi final (+ Finance) | T32–T34 | S4, S5 |
| 11. Persetujuan naskah final | T35–T37, bagian 10 | S4 |
| 12. TTD, distribusi, arsip | T38–T40, bagian 12 | S4, S5 |
| 13. Serah terima ke PIC pelaksana | Bagian 16 butir 1–2 | S9 |
| 14–15. Pelaksanaan, laporan triwulanan | Bagian 16 butir 3 | S9 |
| 16. Pantau, sengketa | Bagian 16 butir 4 | S9 |
| 17. Pengingat H-120, keputusan lanjutan | Bagian 16 butir 5–6, bagian 4 | S7, S9 |
| Target waktu | Bagian 11 | S1, S6 |
| P1 Pengembalian | Kolom Alasan, bagian 11 butir 4 | S1, S4 |
| P2 Penolakan | T07, T14, T37 | S4 |
| P3 Eskalasi | Bagian 11 butir 6 | S6 |
| P4 Larangan | Bagian 14 butir 6 | S5 |
| P5 Kerahasiaan | Bagian 14 butir 7 | S5 |
| P6 Nomor registrasi sama | Bagian 3 | S3 |
| P7 Perubahan setelah persetujuan | T17, T23, T31, bagian 10 | S4 |
| P8 Persetujuan dua kali | T13, T35 | S4 |
| P9 PIC pelaksana | Bagian 16 butir 1 | S9 |
| P10 Tidak mandiri | Bagian 16 butir 7, bagian 4 | S7, S9 |

---

## 6. Keputusan

Status per 30 Nov 2026. "Bawaan" dipakai Claude hanya bila Anda memintanya; bila tidak, Claude bertanya dulu.

### 6.1 Sudah diputuskan

| # | Keputusan | Tanggal |
|---|---|---|
| K1 | Semua target dihitung dalam **hari kerja** (mengikuti Alur Lengkap) | 30 Nov 2026 |
| K4 | Head Partnership dan Direksi sama-sama boleh menyetujui, tanpa batas nilai | 27 Nov 2026 |
| K5 | Estimasi nilai usulan terlihat oleh pembuat, atasan, Partnership, Finance, Legal, Direksi | 27 Nov 2026 |
| K7 | Negosiasi dengan mitra, konfirmasi Unit di draf, dan Finance di konfirmasi final **diadopsi** (Alur Lengkap tahap 6–10). Sisa: lihat K7b | 30 Nov 2026 |
| K9 | Auto-renew cukup dikonfirmasi Legal | 27 Nov 2026 |
| K10 | Unit pemilik usulan dari mitra ditunjuk Partnership | 27 Nov 2026 |
| K11 | Struktur atasan cukup per peran | 27 Nov 2026 |
| K12 | Templat Legal Brief: MoU dan MoA; PKS = MoA; Addendum memakai MoA | 27 Nov 2026 |
| K2 | Persetujuan atasan (B) tanpa tenggat waktu | 30 Nov 2026 |
| K3 | Eskalasi tingkat 2 = terlambat 2 hari kerja, tingkat 3 = terlambat 9 hari kerja | 30 Nov 2026 |
| K8 | Pemetaan status lama tetap berlaku; kontrak aktif "Masih Berlaku" (hijau) lalu "Masa Tenggang" (kuning) saat memasuki hari perpanjangan (ATURAN bagian 17) | 30 Nov 2026 |
| K13 | Penyetuju E dan 11: Head Partnership dan Direksi | 30 Nov 2026 |
| K14 | "Review" dipisah dari jenis permintaan; `mode_legal` dipilih per berkas sesuai jenis permintaan | 30 Nov 2026 |
| K15 | Jalur kembali dan tolak ditambahkan (T26, T34, T36, T37) | 30 Nov 2026 |
| K16 | Target waktu usulan awal dipakai sebagai nilai bawaan | 30 Nov 2026 |
| K17 | Pengisi Legal Brief: Partnership | 30 Nov 2026 |
| K18 | Pengakhiran wajib lewat persetujuan awal (E) lalu persetujuan final (11) | 30 Nov 2026 |
| K19 | Laporan tiap triwulan (90 hari); laporan terakhir bertenggat H-90 sebelum berakhir | 30 Nov 2026 |
| K20 | Hitung mundur pengingat paling awal 120 hari; Partnership menerima mulai H-120 | 30 Nov 2026 |
| K2b | Konfirmasi mitra (F) tanpa tenggat | 30 Nov 2026 |
| K6 | Nomor registrasi terpisah per entitas: UPITRA, TEN, PCR (tabel `entitas`) | 30 Nov 2026 |
| K7b | Legal boleh mengembalikan berkas dari analisis hukum ke kajian (T23) | 30 Nov 2026 |
| K8b | Warna: >120 hijau, 91–120 kuning, 61–90 kuning-oranye, 31–60 oranye, 1–30 merah, ≤0 Berakhir | 30 Nov 2026 |
| K19b | Tenggat laporan hari ke-90 tiap periode; laporan terakhir H-90 sebelum berakhir | 30 Nov 2026 |
| K21 | Tidak ada jalur cepat; semua lewat alur penuh | 30 Nov 2026 |
| — | Alur Kerja Sama Versi Lengkap (17 langkah, 4 tahap) menjadi acuan utama | 30 Nov 2026 |

### 6.2 Belum terjawab

| # | Pertanyaan | Bawaan bila diminta | Menghalangi |
|---|---|---|---|
| K6b | Contoh format nomor registrasi yang sekarang berlaku di UPITRA, TEN, PCR; apakah urutan nomor lama dilanjutkan | `REG/{KODE}/{YYYY}/{NNNN}`, mulai 0001 | S3 (hanya isi format, struktur tidak terhalang) |

---

## 7. Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Migrasi status kontrak yang sedang berjalan salah petakan | Berkas macet atau melompati persetujuan | Pemetaan dikonfirmasi Legal, `jalur_lama`, dry run di salinan database |
| Alur menjadi panjang (19 status proses, persetujuan pimpinan dua kali, putaran negosiasi) | Pengguna menganggap lambat | Garis waktu jelas, antrean "menunggu saya", SLA tampil |
| Alur Lengkap direvisi lagi setelah kode dibangun | Kerja ulang | Putuskan K13, K15 lebih dulu; tabel transisi di satu modul |
| Data pribadi PIC mitra | Kebocoran | Ikuti SECURITY.md, tidak di log/email, batasi peran |
| Vercel Hobby hanya cron harian | Eskalasi tidak real-time | Cukup untuk target dalam hari kerja; jalankan bersama job 07:00 |

---

## 8. Laporan: yang masih perlu diperbaiki (per 30 Nov 2026)

1. **1 pertanyaan tersisa** (bagian 6.2): K6b, contoh format nomor registrasi per entitas. Tidak menghalangi tahap mana pun; format dapat diisi di pengaturan.
2. **Ketidakkonsistenan antar dokumen perusahaan** yang sebaiknya dirapikan di sumbernya:
   - Penyetuju E dan 11: Alur Lengkap menulis "Direksi", keputusan K13 "Head Partnership dan Direksi". Sebaiknya teks Alur Lengkap disesuaikan.
   - "Review" masih tercantum di daftar jenis permintaan Alur Lengkap (K14 memisahkannya).
   - Templat brief masih menulis "Requester/User", sedangkan K17 menetapkan Partnership.
   - Alur Lengkap langkah 17 menulis H-90 dan pengakhiran langsung ke tahap 1–2; keputusan K20 dan K18 mengubahnya.
   - Teks SOP masih bernomor 1–8 dan belum memuat persetujuan final, negosiasi, dan Tahap IV. Salah ketik: "Operasioal", "pintuk", "analisin".
3. **Kontradiksi dengan aturan lama** yang perlu persetujuan pemilik sistem: `CLAUDE.md` bagian 4 butir 5 dan bagian 5 (persetujuan berjenjang dan alur status), aturan 3 (klasifikasi warna, diganti K8), 4 dan 5 (reminder, dibatasi 120 hari oleh K20), 7 (ambang Direksi), aturan 10 (visibilitas nilai); `ATURAN.md` bagian 6 butir 1 dan 6.
4. **Berkas rujukan hilang:** `BREAKDOWN.md` dan `SECURITY.md`.
5. **Di luar cakupan:** unggah file langsung, impor data awal, SSO/MFA, ekspor Excel/PDF, WhatsApp (daftar "Belum ada" di `README.md`).
