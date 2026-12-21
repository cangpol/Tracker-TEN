# PROMPT_PERBAIKAN_SOP.md — Prompt Kerja Penyesuaian Alur SOP

Prompt siap tempel untuk mengerjakan [`RENCANA_PERBAIKAN_SOP.md`](RENCANA_PERBAIKAN_SOP.md) bersama Claude di VS Code (ekstensi Claude Code). Aturan yang diikuti: [`ATURAN_ALUR_SOP.md`](ATURAN_ALUR_SOP.md).

---

## A. Cara pakai di VS Code

1. Buka folder repositori `Tracker-TEN` di VS Code, lalu buka panel Claude Code.
2. Buat cabang per tahap sebelum mulai, misalnya `git checkout -b sop/s1-sla`.
3. Tempel **Prompt Dasar** (bagian B) di awal setiap sesi baru.
4. Tempel prompt tahap (bagian C) **satu per sesi**. Tinjau rencana Claude sebelum menyetujui perubahan berkas.
5. Setelah tahap selesai: jalankan tes, tempel **Prompt Verifikasi Tahap** (bagian D), lalu **Prompt Tinjauan Keamanan** (bagian E).
6. Merge lewat PR, baru lanjut ke tahap berikutnya.
7. Tes butuh PostgreSQL kosong khusus tes:
   ```bash
   TEST_DATABASE_URL=postgresql://postgres:ganti_ini@127.0.0.1:5432/partnership_ten_uji npm test
   ```
8. Jangan menempel data asli (nilai kontrak, nama mitra sebenarnya, kontak, NPWP) ke prompt. Pakai data fiktif.
9. PostgreSQL tes bisa dijalankan dengan Docker (lihat `README.md`, bagian "Menjalankan lokal").
10. S4 mengganti nama status yang dipakai layar. Gabungkan S4 ke `main` bersama S5 (cabang S5 dibuat dari cabang S4) agar aplikasi di `main` tidak rusak di antara keduanya.

---

## B. Prompt Dasar (tempel di awal setiap sesi)

```text
Kamu membantu menyesuaikan aplikasi Partnership TEN dengan Alur Kerja Sama Versi Lengkap (17 langkah, 4 tahap), SOP Partnership, Formulir Usulan Kerja Sama, dan templat Legal Request Brief.

Baca dulu sebelum mengerjakan apa pun:
- CLAUDE.md dan ATURAN.md (konteks dan aturan pengembangan)
- ATURAN_ALUR_SOP.md (aturan alur baru; untuk alur status, peran alur, SLA, dan data usulan, berkas ini yang berlaku)
- RENCANA_PERBAIKAN_SOP.md (tahapan dan keputusan)
- Kode terkait: server/logika.js, server/akses.js, server/kontrak.js, server/data.js (penyaringan kolom nilai), server/db.js, server/jobs.js, server/notifikasi.js, server/pengguna.js, server/master.js, server/app.js, server/demo.js, dan client/src/pages/

Catatan repositori: BREAKDOWN.md dan SECURITY.md dirujuk dokumen dan komentar kode tetapi tidak ada. Jangan mengarang isinya. Bila sebuah aturan bergantung padanya (misalnya perlindungan data pribadi PIC mitra), sebutkan dan tanya saya.

Aturan kerja:
1. Jawab dan tulis dokumentasi dalam Bahasa Indonesia.
2. Kerjakan HANYA tahap yang saya minta. Jangan mengerjakan tahap lain sekaligus.
3. Butir bertanda [TERBUKA] belum diputuskan. Bila tugas bergantung padanya, berhenti dan tanya saya.
4. Status hanya berubah lewat tabel transisi di satu modul. Hak akses dan validasi di server.
5. Migrasi database hanya DITAMBAH di akhir daftar MIGRASI di server/db.js. Jangan mengubah migrasi lama.
6. Tabel riwayat_status, persetujuan, audit_log, penugasan hanya INSERT.
7. Tes yang ada jangan dihapus atau dilemahkan. Bila aturan baru memang mengganti perilaku lama, ubah tesnya dan tulis alasannya.
8. Data contoh, seed, dan tes memakai data fiktif.
9. Sebelum mengubah berkas, jelaskan rencanamu singkat (berkas yang disentuh, migrasi, tes) dan tunggu persetujuan saya.
10. Di akhir tugas laporkan: apa yang berubah, butir aturan (T.., bagian ..) yang dipenuhi, cara menguji, dampak keamanan, dan sisa pekerjaan.

Konfirmasi bahwa kamu sudah membaca berkas di atas, lalu sebutkan butir [TERBUKA] yang menghalangi tahap yang akan saya minta.
```

---

## C. Prompt per tahap

### S0. Keputusan dan dokumen dasar

```text
Kerjakan tahap S0 di RENCANA_PERBAIKAN_SOP.md. Jangan mengubah kode.

Tugas:
1. Tampilkan keputusan yang belum terjawab satu per satu dalam bentuk pertanyaan singkat dengan usulan bawaannya. Tunggu jawaban saya. Sumbernya RENCANA bagian 6.2, ditambah butir berikut yang belum tercantum di sana:
   a. [TERBUKA] ATURAN_ALUR_SOP bagian 8 butir 2: pemetaan risiko ke tingkat risiko.
   b. [TERBUKA] ATURAN_ALUR_SOP bagian 10 butir 4: ambang perubahan nilai yang dianggap pokok.
   c. Nomor registrasi hanya dibuat di T03, padahal usulan dari mitra (mulai di seleksi), berkas pengakhiran (mulai di kajian), dan jalur inventaris (mulai di menunggu_ttd) tidak melewati T03. Kapan nomornya dibuat? Usulan bawaan: saat berkas dibuat.
   d. K20 membatasi pengingat paling awal H-120, tetapi pengingat acuan notice bisa jatuh lebih awal bila masa pemberitahuan panjang (contoh: notice 180 hari). Ikut dibatasi atau tidak? Usulan bawaan: tidak dibatasi, agar batas notice tidak terlewat.
   Tambahkan juga butir a–d ke RENCANA bagian 6.
2. Setelah saya jawab, perbarui ATURAN_ALUR_SOP.md: ganti setiap tanda [TERBUKA] yang sudah diputuskan dengan keputusan dan tanggalnya. Biarkan yang belum diputuskan.
3. Periksa rujukan ke BREAKDOWN.md dan SECURITY.md di CLAUDE.md dan ATURAN.md. Berkas itu tidak ada di repositori. Usulkan dua pilihan: tambahkan berkasnya, atau ubah rujukan. Tunggu pilihan saya.
4. Laporkan tahap mana yang sekarang sudah bisa dikerjakan.
```

### S1. Mesin SLA hari kerja

```text
Kerjakan tahap S1 (Mesin SLA) sesuai ATURAN_ALUR_SOP.md bagian 11 butir 1–5.

Tugas:
1. Di server/logika.js tambahkan fungsi hari kerja (zona Asia/Jakarta, Senin–Jumat dikurangi hari libur) dan fungsi hitungSla yang menghasilkan masuk_kelompok_pada, tenggat_sla, hari_kerja_berjalan, sisa_hari_kerja, status_sla dari riwayat_status.
2. Migrasi baru: tabel hari_libur (tanggal unik, keterangan); kunci pengaturan untuk target per kelompok SLA dan pemetaan status → kelompok. Untuk status lama sekarang, petakan sementara: review_legal → analisis, review_finance → kajian_persetujuan, persetujuan_direksi → kajian_persetujuan, menunggu_ttd → ttd.
3. Endpoint kelola hari libur (peran legal; nanti partnership) dengan audit log.
4. Tambahkan bidang SLA turunan pada respons daftar dan detail kontrak, dan panel "menunggu saya" di dashboard berurut keterlambatan.
5. Tampilkan chip status SLA (warna + label) di Daftar dan Detail.
6. Tes unit nilai batas: Jumat → Senin, hari libur di tengah, tengah malam WIB, reset jam setelah pengembalian, perpindahan dalam kelompok yang sama tidak mereset.

Catatan kode:
- Sudah ada panelLegal, panelFinance, dan kartu menunggu_anda di server/kontrak.js. Kembangkan itu menjadi antrean "menunggu saya", jangan membuat panel kedua yang tumpang tindih.
- Kelompok ttd bertenggat tanggal_jadwal_ttd, kolom yang baru ada di S3. Sampai saat itu tenggat dan status SLA kelompok ttd kosong.
- Status draft tidak punya kelompok SLA.

Batasan: target dan pemetaan dibaca dari pengaturan, tidak di-hardcode. Jangan mengubah alur status pada tahap ini.
```

### S2. Peran dan penugasan

```text
Kerjakan tahap S2 sesuai ATURAN_ALUR_SOP.md bagian 2 dan 7.

Tugas:
1. Tambahkan peran partnership dan atasan_unit di server/akses.js (PERAN, LABEL_PERAN, ISTIMEWA, IZIN, RINGKAS_PERAN). atasan_unit dibatasi divisi seperti pic. partnership melihat semua divisi.
2. Migrasi baru: perluas CHECK peran, kolom pengguna.kepala (boolean), tabel penugasan (kontrak_id, peran, pengguna_id, ditugaskan_oleh, waktu) dengan trigger hanya INSERT.
3. Endpoint tugaskan/pindahkan PIC Partnership dan PIC Legal (pemindahan oleh kepala, alasan wajib, audit log).
4. Ubah penerima notifikasi alur kerja: ke pengguna yang ditugaskan bila ada, ke peran bila belum.
5. Halaman Pengguna: kelola peran baru, kepala, atasan. Akun demo fiktif untuk peran baru di server/demo.js.
6. Tes: pemberian peran baru butuh persetujuan Admin Sistem kedua; isolasi divisi atasan_unit; penugasan tidak bisa diubah/dihapus; notifikasi ke orang yang ditugaskan.

Catatan kode:
- boleh() hanya melihat peran, sedangkan "Head Partnership" = peran partnership + kepala. Hak yang khusus kepala (menyetujui, memindahkan penugasan) harus memeriksa data pengguna, termasuk isi sesi.
- Label lama berubah: pic "PIC Unit" menjadi "Unit Pengusul", direksi "HQ / TEN (Direksi)" menjadi "Pimpinan". Perbarui juga label di client dan RINGKAS_PERAN.
- Tambahkan partnership ke IZIN.lihat_nilai (ATURAN bagian 2 butir 4).

Batasan: jangan mengubah tabel transisi pada tahap ini.
```

### S3. Model data usulan

```text
Kerjakan tahap S3 sesuai ATURAN_ALUR_SOP.md bagian 3, 4 (kolom saja), 8, 9, 10 butir 1–2, dan 12.

Tugas:
1. Migrasi baru: tabel usulan (kolom bagian 8), tabel legal_brief beserta legal_brief_versi, brief_pihak, brief_peran, brief_alur, brief_termin, brief_klausul (bagian 9, varian MoU dan MoA), kolom baru di kontrak (nomor_registrasi unik, jenis_permintaan, kontrak_induk_id, siklus_persetujuan, jalur_lama, lokasi_arsip_asli, tanggal_distribusi_salinan, pengusul_id), kolom baru counterparty, persetujuan.siklus serta tahap dan keputusan baru, kategori dokumen baru, jenis dokumen MoA dan Addendum. Gunakan CHECK untuk semua pilihan tetap.
2. Tabel master entitas (kode, nama, format_nomor, aktif; isi awal UPITRA, TEN, PCR) dan kolom kontrak.entitas_id wajib (K6). Penomoran registrasi aman bersamaan: tabel penghitung per entitas per tahun dengan kunci baris di dalam transaksi. Format dari entitas.format_nomor (bawaan REG/{KODE}/{YYYY}/{NNNN}); tanya saya soal K6b bila belum dijawab.
3. Validasi kolom wajib Formulir di server (fungsi terpisah yang diuji), dipakai nanti oleh T01.
4. Penyaringan estimasi_nilai sesuai keputusan K5.
5. Endpoint baca/ubah usulan dan legal_brief dengan hak akses per peran dan status (bagian 8 butir 4).
6. Tes: penomoran 20 permintaan bersamaan tanpa duplikat (dua entitas berbeda punya urutan sendiri), validasi wajib, visibilitas estimasi_nilai per peran, isolasi divisi.

Catatan kode:
- persetujuan hanya INSERT dan sudah berisi tahap 'direksi'. CHECK baru harus tetap menerima semua nilai lama.
- estimasi_nilai bergantung pada orangnya (pembuat usulan), bukan hanya peran. saring() di server/data.js saat ini membuang dibuat_oleh dan menyaring per peran, jadi perlu disesuaikan.

Batasan: data pribadi PIC mitra tidak masuk log atau email. Jangan mengubah tabel transisi pada tahap ini.
```

### S4. Mesin status baru

```text
Kerjakan tahap S4 sesuai ATURAN_ALUR_SOP.md bagian 5, 6 (T01–T45), 10, dan 13.

Sebelum menulis kode, tampilkan:
- daftar perubahan pada STATUS, TRANSISI, OLEH, EFEK, WAJIB_ALASAN;
- tes lama yang akan berubah perilakunya beserta alasannya;
- rencana migrasi data status lama.
Tunggu persetujuan saya.

Tugas:
1. server/logika.js: STATUS dan TRANSISI baru, cekTransisi dengan syarat server per baris tabel, transisiTersedia. Hapus syarat dokumen draft sebelum Legal. Persetujuan pimpinan awal wajib sebelum brief_legal dan persetujuan final wajib sebelum menunggu_ttd.
2. server/akses.js: OLEH sesuai kolom Pelaku; four-eyes di T03, T05, T11, T13, T20, T25, T33, T35; kunci kolom pokok setelah T13 kecuali lewat T17/T23/T31.
3. server/kontrak.js: catat persetujuan per tahap dan siklus; endpoint aksi konfirmasi untuk konfirmasi_draf dan konfirmasi_final (bagian 10 butir 6); putaran_negosiasi; T17/T23/T31 menaikkan siklus_persetujuan; EFEK notifikasi sesuai kolom "Diberi tahu"; nomor registrasi dibuat di T03.
4. Migrasi data: pemetaan status lama (bagian 13), riwayat dengan pelaku sistem, jalur inventaris untuk Legal.
5. Tes: setiap baris T01–T45 (sah, pelaku salah 403, status salah 409, alasan kosong), four-eyes, siklus persetujuan, kunci kolom pokok, migrasi, dan regresi seluruh tes pemantauan masa berlaku.

Catatan kode:
- Nama status lama juga tertulis di CHECK dan DEFAULT 'draft' pada server/db.js; LABEL, TAHAP, STATUS_PERAN, EFEK, UANG_DALAM_PROSES, panelFinance, panelLegal, dan kartu dalam_proses di server/kontrak.js; STATUS_PIC_BOLEH_UBAH dan TAHAP_SETUJU di server/akses.js; pemetaan status SLA dari S1; server/demo.js; dan client. Cari semuanya sebelum menyusun rencana.
- ambang_direksi tidak lagi menentukan routing (ATURAN bagian 10 butir 5).
- T41, T43, dan T44 bergantung pada berkas anak yang baru dibuat di S7. Sampai S7 selesai, pertahankan transisi manual aktif → negosiasi_perpanjangan, aktif → diputus, dan endpoint perpanjangan, agar kontrak aktif tetap bisa diurus. Ketiganya dicabut di S7.
- Berkas yang tidak melewati T03 tetap harus punya nomor registrasi (keputusan S0 butir c).

Batasan: K13, K15, K7b, dan K21 sudah diputuskan (RENCANA bagian 6.1): T23 aktif, tidak ada jalur cepat.
```

### S5. Layar alur

```text
Kerjakan tahap S5 sesuai ATURAN_ALUR_SOP.md bagian 14.

Tugas:
1. client/src/pages/Form.jsx: form usulan bertahap mengikuti urutan Formulir A–H, simpan draf, ringkasan sebelum "Ajukan ke atasan". Label memakai istilah Formulir.
2. client/src/pages/Detail.jsx: tab Usulan (A–J, bagian J hanya diisi Partnership), tab Brief Legal, garis waktu empat tahap (A–F, 1–5, 6–12, 13–17) dengan putaran negosiasi, pemegang berkas, dan status SLA, panel konfirmasi (Unit, Partnership, Finance), tombol aksi dari transisiTersedia, kolom alasan wajib untuk pengembalian/penolakan.
3. Dashboard: antrean "menunggu saya" per peran, corong usulan untuk Partnership.
4. Peringatan P4 (sebelum aktif) dan P5 (NDA belum ada + data sensitif).
5. Tangani kondisi kosong, memuat, gagal. Warna selalu disertai label.
6. Uji manual alur penuh dengan akun demo: usulan → atasan → seleksi → kajian → Finance → Pimpinan → konfirmasi mitra → brief → cek → analisis → draf → konfirmasi draf → negosiasi (2 putaran) → finalisasi → konfirmasi final → persetujuan final → TTD → aktif. Laporkan hasil tiap langkah.

Batasan: tampilan hanya mengikuti server; jangan menambah aturan di client yang tidak ada di server.
```

### S6. Eskalasi SLA

```text
Kerjakan tahap S6 sesuai ATURAN_ALUR_SOP.md bagian 11 butir 6–7.

Tugas:
1. server/jobs.js: jalankanEskalasiSla, idempoten lewat tabel eskalasi_sla (migrasi baru, unik per kontrak, riwayat masuk kelompok, tingkat).
2. Penerima per tingkat: pemegang berkas → atasan per peran (atasan_unit divisi untuk Unit; kepala peran untuk Partnership/Legal; Head Partnership untuk Finance/Pimpinan) → Head Partnership/Head Legal. Kelompok milik Unit atau Pimpinan naik ke Head Partnership.
3. Panggil dari job pengingat 07:00 WIB yang sudah ada; gabungkan ke ringkasan email harian (tanpa nilai).
4. Tampilkan riwayat eskalasi di detail kontrak.
5. Tes: job dua kali tidak ganda; tingkat naik sesuai hari kerja; penerima benar; berkas yang sudah pindah tahap tidak dieskalasi.

Catatan kode: pengiriman_notifikasi mewajibkan aturan_id sehingga tidak bisa dipakai untuk eskalasi. Perluas kirimDigest agar membaca juga eskalasi_sla, termasuk pengulangan email gagal.
```

### S7. Addendum, perpanjangan, pengakhiran

```text
Kerjakan tahap S7 sesuai ATURAN_ALUR_SOP.md bagian 4 dan T39, T41, T43, T44.

Tugas:
1. Endpoint "Ajukan addendum / perpanjangan" (oleh Unit, mulai di usulan_draft) dan "Ajukan pengakhiran" (oleh Partnership, mulai di kajian; wajib lewat persetujuan awal T13 sebelum brief_legal, K18) dari kontrak aktif membuat berkas anak dengan kontrak_induk_id dan isian awal dari induk.
2. Membuat anak perpanjangan memindahkan induk ke negosiasi_perpanjangan (T41). Anak ditolak/dibatalkan mengembalikan induk ke aktif (T44).
3. T39 menerapkan efek ke induk dalam satu transaksi (perpanjangan, addendum, pengakhiran) dan mencatat riwayat di keduanya.
4. Batasi endpoint perpanjangan langsung hanya untuk konfirmasi auto-renew (sesuai keputusan K9).
5. Tombol "Ajukan perpanjangan" di tabel prioritas dashboard membuka usulan anak.
6. Cabut transisi manual aktif → negosiasi_perpanjangan dan aktif → diputus yang dipertahankan sejak S4 (T41, T43).
7. Tes ketiga efek, pengakhiran tanpa persetujuan awal ditolak di T19, pembatalan anak, dan reminder induk yang direset setelah perpanjangan.
```

### S8. Dashboard dan laporan

```text
Kerjakan tahap S8 sesuai ATURAN_ALUR_SOP.md bagian 14 butir 3–4 dan bagian 17 (klasifikasi warna per sisa hari, batas di pengaturan).

Tugas:
1. Corong usulan per periode (masuk seleksi, lolos seleksi, disetujui pimpinan, ditandatangani, ditolak, dibatalkan).
2. Kepatuhan SLA per kelompok dan per pemegang berkas (persentase tepat waktu, rata-rata hari kerja).
3. Daftar berkas terlambat dengan tingkat eskalasi.
4. Ekspor CSV memuat nomor registrasi, jenis permintaan, tahap, pemegang berkas, status SLA. Kolom nilai mengikuti hak akses. Netralkan sel berawalan =, +, -, @.
5. Tes angka dengan data fiktif dan pembatasan kolom per peran.

Catatan kode: netralisasi CSV sudah ada (csvSel di server/kontrak.js), pakai ulang. Klasifikasi warna mengganti hitung() dan rentang() di server/logika.js, kunci batas_kuning_hari dan batas_oranye_hari, halaman Pengaturan, label di email pengingat (server/jobs.js), dan chip di client.
```

### S9. Pelaksanaan dan pemantauan (Tahap IV)

```text
Kerjakan tahap S9 sesuai ATURAN_ALUR_SOP.md bagian 16.

Tugas:
1. Migrasi baru: tabel serah_terima, kewajiban_milestone, laporan_berkala; kategori dokumen berita_serah_terima; perluas CHECK aturan_reminder.peran_penerima dengan partnership dan tambah aturan bawaan berakhir H-120 untuk partnership (K20); batasi hari_sebelum maksimal 120 di server/master.js (perlakuan acuan notice mengikuti keputusan S0 butir d). Tabel kewajiban_milestone belum ada di database.
2. Saat kontrak menjadi aktif (T38), buat tugas serah terima dengan SLA 5 hari kerja. Endpoint isi serah terima (Partnership) dan konfirmasi terima (PIC pelaksana).
3. Bentuk jadwal laporan triwulanan otomatis dari tanggal_mulai sampai tanggal_berakhir. Endpoint kirim laporan (PIC pelaksana) dan tinjau (Partnership). Laporan terlambat masuk pengingat dan eskalasi.
4. Penanda sengketa memberi tahu PIC Legal.
5. Pengingat H-120 ke Partnership dan pencatatan keputusan lanjutan (perpanjangan, perubahan, pengakhiran, dibiarkan berakhir) yang membuka berkas anak sesuai bagian 4.
6. Layar: tab Pelaksanaan di detail kontrak (serah terima, tonggak, laporan), antrean Partnership untuk serah terima tertunda dan laporan terlambat.
7. Tes sesuai bagian 15 butir 10, plus isolasi divisi PIC pelaksana.

Batasan: K19 dan K20 sudah diputuskan (ATURAN bagian 16), termasuk K19b.
```

### S10. Penutup

```text
Kerjakan tahap S10.

Tugas:
1. Perbarui README.md (peran, alur, aturan bisnis, "Belum ada"), CLAUDE.md bagian 5, dan ATURAN.md bagian 6 agar sesuai ATURAN_ALUR_SOP.md. Tunjukkan diff dan tunggu persetujuan.
2. Jalankan seluruh tes dan laporkan hasilnya apa adanya.
3. Jalankan Prompt Laporan Kesesuaian SOP (bagian F).
```

---

## D. Prompt Verifikasi Tahap (setelah tiap tahap)

```text
Verifikasi tahap {S..} yang baru selesai terhadap ATURAN_ALUR_SOP.md dan RENCANA_PERBAIKAN_SOP.md. Jangan mengubah kode.

Laporkan dalam tabel: butir aturan (nomor T.. atau bagian), status (terpenuhi / sebagian / belum), bukti (berkas:baris dan nama tes), catatan.
Lalu sebutkan:
- tes yang berubah perilakunya dan alasannya;
- hal yang tidak bisa kamu verifikasi dari kode;
- pekerjaan yang tersisa untuk tahap ini.
```

---

## E. Prompt Tinjauan Keamanan

```text
Tinjau keamanan diff cabang ini terhadap main, dengan fokus perubahan alur SOP. Jangan memperbaiki apa pun dulu.

Periksa dan laporkan per temuan (keparahan, berkas:baris, penjelasan, saran):
1. Transisi yang bisa dilewati: pelaku tanpa hak, status di luar tabel, four-eyes yang bisa diakali (misalnya membuat lalu menyetujui lewat akun lain dalam divisi sama).
2. Isolasi divisi untuk pic dan atasan_unit di semua endpoint baru (IDOR).
3. Kebocoran nilai (nilai_kontrak, estimasi_nilai) ke peran tanpa hak, termasuk di notifikasi, email, ekspor, dan respons daftar.
4. Data pribadi PIC mitra di log, email, atau audit log.
5. Kunci kolom pokok setelah persetujuan pimpinan dan sahnya persetujuan per siklus.
6. Penomoran registrasi bersamaan dan idempotensi job eskalasi.
7. Tabel yang seharusnya hanya INSERT.
8. Tes yang dihapus atau dilemahkan.

Urutkan berdasarkan keparahan, lalu tanya saya mana yang diperbaiki.
```

---

## F. Prompt Laporan Kesesuaian SOP

```text
Susun laporan kesesuaian aplikasi terhadap SOP Partnership dan Formulir Usulan Kerja Sama, berdasarkan kode saat ini. Jangan mengubah kode.

Gunakan matriks keterlacakan di RENCANA_PERBAIKAN_SOP.md bagian 5. Untuk setiap butir laporkan: status (sesuai / sebagian / belum / bertentangan), bukti di kode dan tes, dan perbaikan yang masih perlu.
Tambahkan:
- butir [TERBUKA] yang masih tersisa;
- perbedaan antara aplikasi dan SOP yang membutuhkan revisi SOP, bukan revisi kode;
- risiko yang tersisa.
Tulis hasilnya ke LAPORAN_KESESUAIAN_SOP.md.
```

---

## G. Prompt Utilitas

**Mengubah aturan alur**

```text
Saya ingin mengubah aturan alur: {aturan lama} menjadi {aturan baru}.

Tugas: (1) jelaskan dampaknya pada tabel transisi T.., SLA, hak akses, notifikasi, migrasi, dan tes; (2) usulkan perubahan teks pada ATURAN_ALUR_SOP.md; (3) tunggu persetujuan saya sebelum mengubah kode.
```

**Perbaikan bug alur**

```text
Ada bug di alur: {deskripsi dengan data FIKTIF}. Status awal: {status}. Peran: {peran}. Aksi: {aksi}. Yang terjadi: {hasil}. Yang diharapkan menurut ATURAN_ALUR_SOP.md {T.. / bagian ..}: {harapan}.

Tugas: temukan akar masalah, buat tes yang gagal lebih dulu, perbaiki sekecil mungkin, pastikan seluruh tes lulus. Laporkan dampak keamanan.
```
