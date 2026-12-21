# ATURAN_ALUR_SOP.md — Aturan Alur Kerja Sama Sesuai SOP Partnership

Aturan ini menyesuaikan Partnership TEN dengan dokumen perusahaan berikut:

- **Alur Kerja Sama Versi Lengkap** (presentasi 5 slide, 4 tahap, langkah A–F dan 1–17), disingkat **Alur Lengkap**. **Diadopsi sebagai acuan utama 30 Nov 2026.**
- **SOP Kerja Sama dengan Mitra: dari Usulan hingga Penandatanganan** (Corporate Partnership), disingkat **SOP**. Teks pengendaliannya tetap berlaku; penomoran tahapnya digantikan Alur Lengkap.
- **Formulir Usulan Kerja Sama** bagian A–J, disingkat **Formulir**.
- **Legal Request Brief** varian MoU dan MoA.

Dokumen ini menjadi sumber kebenaran untuk **alur status, peran alur, SLA, data usulan, dan pemantauan pasca-TTD**. Untuk hal itu, dokumen ini menggantikan `CLAUDE.md` bagian 5 dan tabel transisi lama di `server/logika.js` dan `server/akses.js`. Aturan lain di `CLAUDE.md`, `ATURAN.md`, dan `SECURITY.md` tetap berlaku.

Butir bertanda **[TERBUKA]** belum diputuskan pemilik sistem (daftar lengkap: `RENCANA_PERBAIKAN_SOP.md` bagian 6). Claude wajib bertanya sebelum membangun bagian yang bergantung padanya, dan memakai nilai bawaan yang tertulis hanya bila diminta.

---

## 1. Ringkasan alur (rujukan kerja)

| Kode | Langkah (Alur Lengkap) | Pemilik | Output | Target* |
|---|---|---|---|---|
| **Tahap I** | **Alur awal kerja sama** | | | |
| A | Penjajakan awal, tanpa komitmen. NDA lebih dulu bila informasi sensitif dibagikan | Unit Pengusul | — | — |
| B | Ajukan Formulir Usulan, disetujui atasan unit. Usulan inbound dari mitra masuk langsung di C | Unit Pengusul | Formulir disetujui atasan | — |
| C | Terima dan seleksi: catat, nomor registrasi, nilai strategi/kelayakan/prioritas. Hasil: lanjut, perlu diperbaiki (kembali ke B), ditolak | Partnership | Keputusan | 3 hari kerja |
| D | Kaji skema: manfaat, risiko awal, bentuk kerja sama. Finance dilibatkan bila ada nilai | Partnership (+ Finance) | Nota kajian | 5 hari kerja (D–E) |
| E | Persetujuan pimpinan awal sesuai batas kewenangan dan nilai | Pimpinan | Persetujuan tertulis | (bersama D) |
| F | Konfirmasi pokok kerja sama ke calon mitra | Unit Pengusul | Mitra siap lanjut | — |
| **Tahap II** | **Koordinasi Partnership–Legal** | | | |
| 1 | Tetapkan kebutuhan legal (jenis permintaan) | Partnership | Jenis permintaan | 2 hari kerja (1–2) |
| 2 | Isi Legal Brief Request (bukti persetujuan pimpinan dilampirkan) | Partnership | Brief | (bersama 1) |
| 3 | Terima dan periksa kelengkapan. Belum lengkap kembali ke 2. Legal tidak mulai analisis sebelum lengkap | Legal | Brief lengkap / dikembalikan | 1 hari kerja |
| 4 | Analisis kebutuhan hukum: jenis dokumen, isu, klausul, risiko | Legal | Analisis | 3 hari kerja |
| 5 | Susun atau reviu draf | Legal | Draf | 5 hari kerja |
| **Tahap III** | **Negosiasi, persetujuan, penandatanganan** | | | |
| 6 | Konfirmasi draf: tujuan, ruang lingkup, output, kewajiban | Partnership + Unit Pengusul | Draf dikonfirmasi | 3 hari kerja |
| 7 | Kirim draf ke mitra, terima masukan atau redline | Partnership | Redline mitra | 5 hari kerja per putaran (7–8) |
| 8 | Nilai masukan mitra dan revisi draf. Belum disepakati: putaran 7–8 diulang | Legal | Draf revisi | (bersama 7) |
| 9 | Finalisasi aspek hukum, nyatakan siap ditandatangani | Legal | Naskah final | 3 hari kerja (9–10) |
| 10 | Konfirmasi final; Finance memeriksa klausul nilai dan pembayaran | Partnership + Unit + Finance | Naskah final dikonfirmasi | (bersama 9) |
| 11 | Persetujuan naskah final | Pimpinan (penandatangan sesuai kewenangan) | Persetujuan final | 2 hari kerja (11) |
| 12 | Tanda tangan dan distribusi; Legal menyimpan arsip asli | Partnership (arsip: Legal) | Dokumen bertanda tangan tercatat | Sesuai jadwal TTD |
| **Tahap IV** | **Pelaksanaan dan pemantauan** | | | |
| 13 | Serah terima ke PIC pelaksana: salinan, ringkasan kewajiban, tonggak, jadwal laporan | Partnership | Berita serah terima | 5 hari kerja |
| 14 | Laksanakan kerja sama, catat capaian dan kendala | Unit Pengusul (PIC pelaksana) | — | — |
| 15 | Laporan berkala ke Partnership: capaian, kendala, perubahan | Unit Pengusul (PIC pelaksana) | Laporan | Triwulanan |
| 16 | Pantau dan tindak lanjuti; eskalasi masalah; libatkan Legal bila ada sengketa | Partnership | Evaluasi laporan | — |
| 17 | Pengingat masa berlaku ke PIC, tanyakan rencana lanjutan. Perpanjangan/perubahan: Formulir baru. Pengakhiran: Partnership membuka berkas di kajian, lewat persetujuan awal (E) lalu tahap 1–2 | Partnership | Keputusan lanjutan | Hitung mundur mulai H-120 (K20) |

\*Alur Lengkap menyebut target waktu sebagai usulan awal yang belum resmi. Aplikasi memakainya sebagai **nilai bawaan yang dapat diubah** di pengaturan (bagian 11). **Diputuskan 30 Nov 2026 (K16):** usulan awal dipakai sebagai nilai bawaan.

**Pengendalian** yang wajib diterjemahkan ke aplikasi:

- **P1 Pengembalian:** selalu dengan catatan tertulis bagian yang kurang. Pengajuan ulang = permintaan baru untuk perhitungan waktu.
- **P2 Penolakan:** ditutup dengan alasan tercatat dan diberitahukan ke Unit Pengusul. Mengajukan ulang usulan yang sama butuh perubahan substansial.
- **P3 Eskalasi:** target waktu terlampaui → pihak yang menunggu mengingatkan PIC → atasan masing-masing → Head Partnership atau Head Legal.
- **P4 Larangan:** unit tidak menandatangani, menjanjikan nilai, atau memulai pelaksanaan sebelum dokumen ditandatangani pejabat berwenang.
- **P5 Kerahasiaan:** informasi hanya dibagikan setelah NDA berlaku, kecuali Legal menyatakan tidak perlu.
- **P6 Arsip:** Partnership menyimpan Formulir, nota kajian, persetujuan; Legal menyimpan dokumen asli. Semua berkas memakai **nomor registrasi yang sama**.
- **P7 Perubahan setelah persetujuan:** perubahan pokok (nilai, ruang lingkup, jangka waktu), termasuk dari mitra saat negosiasi, yang menyimpang dari persetujuan awal dilaporkan ke Partnership dan dapat memerlukan persetujuan ulang.
- **P8 Persetujuan pimpinan dua kali:** persetujuan awal atas kajian (E) dan persetujuan naskah final (11) sebelum tanda tangan.
- **P9 PIC pelaksana:** setiap kerja sama yang ditandatangani punya PIC pelaksana.
- **P10 Tidak mandiri:** perpanjangan, perubahan, dan pengakhiran selalu melalui Partnership dan Legal; unit tidak memperpanjang atau mengubah kesepakatan sendiri.

---

## 2. Peran

| Peran (kode) | Padanan SOP | Status | Hak inti |
|---|---|---|---|
| `pic` (label: Unit Pengusul) | Unit Pengusul, PIC pelaksana | Sudah ada | Buat dan ubah usulan unitnya, ajukan ke atasan, konfirmasi mitra (F), konfirmasi draf (6) dan naskah final (10), laksanakan dan laporkan triwulanan (14–15) |
| `atasan_unit` | Atasan unit pengusul | **Baru** | Setujui atau kembalikan usulan unitnya (Formulir bagian I). Cakupan divisi sendiri |
| `partnership` | Divisi Partnership | **Baru** | Seleksi, nomor registrasi, kajian, brief Legal, konfirmasi draf, negosiasi dengan mitra, konfirmasi final, atur TTD, serah terima, pantau laporan, pengingat. Lihat semua unit |
| `direksi` (label: Pimpinan) | Pimpinan | Sudah ada | Persetujuan awal (E) dan persetujuan naskah final (11) sesuai batas kewenangan. Siapa penyetuju: lihat bagian 10 butir 5 |
| `legal` | Divisi Legal | Sudah ada | Tahap 3–5, 8, 9, catat dokumen asli, aktifkan kontrak, tangani sengketa (16) |
| `finance` | Finance | Sudah ada | Tinjau usulan bernilai di tahap D; periksa klausul nilai dan pembayaran di konfirmasi final (10) |
| `admin_sistem`, `viewer` | — | Sudah ada | Tidak berubah |

Tambahan pada `pengguna`:

- `kepala` (boolean): menandai Head Partnership dan Head Legal sebagai tujuan eskalasi tingkat akhir (P3).
- **Diputuskan 27 Nov 2026:** struktur atasan **cukup per peran** (K11). Tidak ada kolom `atasan_id`. Atasan Unit Pengusul = pengguna `atasan_unit` di divisi yang sama; atasan Partnership dan Legal = pengguna `kepala` di peran itu.

Aturan peran:

1. `partnership` dan `atasan_unit` termasuk peran istimewa: pemberiannya butuh persetujuan Admin Sistem kedua (four-eyes, sama seperti `legal`).
2. `atasan_unit` hanya melihat usulan divisinya sendiri (seperti `pic`).
3. Pemberi keputusan pada setiap titik keputusan **tidak boleh** sama dengan pembuat usulan (aturan four-eyes lama diperluas ke semua titik keputusan baru).
4. **Visibilitas nilai.** **Diputuskan 27 Nov 2026:** (K5) kolom terpisah `estimasi_nilai` di data usulan, terlihat oleh **pembuat usulan, atasan unit, Partnership, Finance, Legal, dan Direksi**. PIC lain di divisi yang sama dan Auditor tidak melihatnya. Kolom `nilai_kontrak` final tetap dibatasi seperti sekarang (`CLAUDE.md` aturan 10), ditambah Partnership.

---

## 3. Satu berkas, satu nomor registrasi

1. Satu usulan = satu baris `kontrak` dari awal sampai arsip. Status awalnya `usulan_draft`.
2. **Nomor registrasi** dibuat otomatis saat usulan masuk ke Partnership (transisi `menunggu_atasan → seleksi`), unik, tidak bisa diubah, dan tampil di semua layar, dokumen, notifikasi, dan ekspor.
3. **Diputuskan 30 Nov 2026 (K6):** tiap entitas punya nomor registrasi sendiri. Entitas saat ini: **UPITRA**, **TEN**, **PCR**.
   - Tabel master baru `entitas` (`id`, `kode`, `nama`, `aktif`), dikelola Admin/Legal; entitas baru dapat ditambah tanpa ubah kode.
   - Kolom baru `kontrak.entitas_id` (wajib). Unit Pengusul memilihnya di Formulir; Partnership dapat mengoreksinya sampai seleksi (T07). Setelah nomor terbit, entitas terkunci.
   - Format bawaan `REG/{KODE_ENTITAS}/{YYYY}/{NNNN}` (mis. `REG/TEN/2026/0001`), urut per entitas per tahun, dibuat di dalam transaksi dengan kunci per entitas agar tidak ganda. Pola format disimpan per entitas di `entitas.format_nomor` agar bisa disesuaikan dengan format yang sudah dipakai. **[TERBUKA K6b]** contoh format nomor yang sekarang berlaku di tiap entitas dan apakah nomor lama perlu dilanjutkan urutannya.
   - Dashboard, daftar, dan ekspor dapat difilter per entitas.
4. `nomor_kontrak` tetap terpisah dan baru wajib saat `aktif`.
5. Penawaran yang datang langsung dari mitra dibuat oleh Partnership dengan `sumber_usulan = penawaran_mitra`, langsung berstatus `seleksi`, dan wajib menunjuk divisi pemilik. **Diputuskan 27 Nov 2026:** unit pemilik ditunjuk oleh **Partnership** (K10).

---

## 4. Jenis permintaan

Kolom `jenis_permintaan`: `baru`, `addendum`, `perpanjangan`, `pengakhiran` (Formulir bagian C, SOP tahap 1).

Alur Lengkap tahap 1 juga menyebut "review" di daftar jenis permintaan. Di aplikasi, "review" disimpan sebagai `mode_legal` di brief (bagian 9.1), bukan sebagai `jenis_permintaan`. **Diputuskan 30 Nov 2026 (K14):** dipisah. Legal memilih `mode_legal` per berkas sesuai jenis permintaannya (mis. `baru` dengan draf dari mitra = `review`).

1. `addendum`, `perpanjangan`, `pengakhiran` wajib menunjuk `kontrak_induk_id` (kontrak berstatus `aktif` atau `negosiasi_perpanjangan`).
2. Titik masuk menurut Alur Lengkap (langkah 17):
   - `perpanjangan` dan `addendum` (perubahan): Unit Pengusul mengajukan **Formulir Usulan baru** (berkas anak mulai di `usulan_draft`) dan melewati alur penuh.
   - `pengakhiran`: **Partnership** membuat berkas anak langsung di `kajian` (tanpa Formulir dan seleksi), lalu **wajib** lewat persetujuan awal (E, T13) sebelum `brief_legal`, dan persetujuan naskah final (11) sebelum TTD. Di `konfirmasi_mitra`, Partnership mencatat pemberitahuan pengakhiran ke mitra. **Diputuskan 30 Nov 2026 (K18).**
3. Berkas anak tidak menjadi `aktif`. Setelah tanda tangan, berkas anak berakhir di status `selesai` dan efeknya diterapkan ke induk dalam satu transaksi:
   - `perpanjangan`: catat perpanjangan pada induk (`tanggal_berakhir` baru, `siklus_perpanjangan + 1`, riwayat lama tetap).
   - `addendum`: dokumen `final_ttd` anak ditautkan ke induk sebagai kategori `adendum`; perubahan kolom pokok induk dicatat di riwayat. Addendum umumnya mengubah **tanggal selesai** atau **termin pembayaran**. Bila tanggal berakhir induk berubah, perlakukan seperti perpanjangan: catat di tabel `perpanjangan`, naikkan `siklus_perpanjangan`, reset reminder, riwayat lama tetap. Perubahan termin dicatat dari `brief_termin` anak.
   - `pengakhiran`: induk berpindah ke `diputus` dengan catatan nomor registrasi anak.
4. Saat berkas anak `perpanjangan` dibuat, induk berstatus `aktif` berpindah otomatis ke `negosiasi_perpanjangan`.
5. Endpoint "catat perpanjangan" langsung oleh Legal hanya tersisa untuk **konfirmasi auto-renew** (`perpanjangan_otomatis = ya`). **Diputuskan 27 Nov 2026:** auto-renew **cukup dikonfirmasi Legal**, tidak lewat alur penuh (K9).
6. Jenis dokumen ditambah `MoA` dan `Addendum`. Nilai lama (`MoU, PKS, NDA, SPK, kontrak_vendor`) tetap. PKS dan MoA adalah dokumen yang sama (PKS = istilah Bahasa Indonesia); label tampilan "MoA / PKS" dan laporan menggabungkan keduanya.

---

## 5. Status

| Status | Langkah | Pemegang berkas | Kelompok SLA |
|---|---|---|---|
| `usulan_draft` | B | Unit Pengusul | — |
| `menunggu_atasan` | B (bagian I) | Atasan unit | `atasan` |
| `seleksi` | C | Partnership | `seleksi` |
| `kajian` | D | Partnership | `kajian_persetujuan` |
| `review_finance` | D (Finance) | Finance | `kajian_persetujuan` |
| `persetujuan_pimpinan` | E | Pimpinan | `kajian_persetujuan` |
| `konfirmasi_mitra` | F | Unit Pengusul | `konfirmasi_mitra` |
| `brief_legal` | 1–2 | Partnership | `brief` |
| `cek_kelengkapan` | 3 | Legal | `cek_kelengkapan` |
| `analisis_hukum` | 4 | Legal | `analisis` |
| `penyusunan_draf` | 5 | Legal | `draf` |
| `konfirmasi_draf` | 6 | Partnership + Unit Pengusul | `konfirmasi_draf` |
| `negosiasi_mitra` | 7 | Partnership | `negosiasi` (per putaran) |
| `revisi_negosiasi` | 8 | Legal | `negosiasi` (per putaran) |
| `finalisasi` | 9 | Legal | `finalisasi` |
| `konfirmasi_final` | 10 | Partnership + Unit + Finance | `finalisasi` |
| `persetujuan_final` | 11 | Pimpinan | `persetujuan_final` |
| `menunggu_ttd` | 12 | Partnership | `ttd` (tenggat = `tanggal_jadwal_ttd`) |
| `aktif` | 13–17 | PIC pelaksana + Partnership | — (dipantau masa berlaku, serah terima, laporan: bagian 16) |
| `negosiasi_perpanjangan` | 17 | PIC pelaksana + Partnership | — |
| `selesai` | akhir berkas anak | — | — |
| `berakhir`, `diputus`, `ditolak`, `dibatalkan`, `arsip` | akhir | — | — |

Status lama `draft`, `review_legal`, `persetujuan_direksi` dihapus dari daftar setelah migrasi (bagian 13). `review_finance` dipertahankan dengan makna baru (Finance di tahap D).

---

## 6. Tabel transisi

Server menolak semua transisi di luar tabel ini (409) dan mencatat penolakan di audit log. Kolom "Alasan" = catatan tertulis wajib (P1, P2). "Tahap Unit/Finance/Partnership" pada syarat = baris di `persetujuan` yang dicatat lewat aksi konfirmasi (bagian 10 butir 6), bukan transisi.

| # | Dari | Ke | Pelaku | Syarat server | Alasan | Diberi tahu |
|---|---|---|---|---|---|---|
| T01 | `usulan_draft` | `menunggu_atasan` | pic (divisi sama) | Kolom wajib Formulir A–H lengkap (bagian 8); lampiran wajib dicentang | — | atasan_unit divisi |
| T02 | `usulan_draft` | `dibatalkan` | pic, partnership | — | wajib | — |
| T03 | `menunggu_atasan` | `seleksi` | atasan_unit (divisi sama, ≠ pembuat) | Simpan keputusan bagian I; buat nomor registrasi | — | partnership |
| T04 | `menunggu_atasan` | `usulan_draft` | atasan_unit | — | wajib | pic divisi |
| T05 | `seleksi` | `kajian` | partnership (≠ pembuat) | Prioritas diisi; PIC Partnership ditugaskan | — | pic divisi |
| T06 | `seleksi` | `usulan_draft` | partnership | — (dikembalikan untuk dilengkapi) | wajib | pic divisi |
| T07 | `seleksi` | `ditolak` | partnership | — | wajib | pic, atasan_unit divisi |
| T08 | `kajian` | `review_finance` | partnership | Nota kajian (dokumen `nota_kajian`) ada; usulan bernilai | — | finance |
| T09 | `kajian` | `persetujuan_pimpinan` | partnership | Nota kajian ada; usulan **tidak** bernilai | — | penyetuju E |
| T10 | `kajian` | `usulan_draft` | partnership | — | wajib | pic divisi |
| T11 | `review_finance` | `persetujuan_pimpinan` | finance (≠ pembuat) | Catat persetujuan tahap `finance` | — | penyetuju E |
| T12 | `review_finance` | `kajian` | finance | Catat `kembalikan` tahap `finance` | wajib | PIC Partnership |
| T13 | `persetujuan_pimpinan` | `konfirmasi_mitra` | penyetuju E (bagian 10 butir 5; ≠ pembuat, ≠ PIC Partnership berkas ini) | Catat persetujuan tahap `pimpinan` untuk siklus saat ini | — | pic divisi, PIC Partnership |
| T14 | `persetujuan_pimpinan` | `ditolak` | penyetuju E | Catat `tolak` tahap `pimpinan` | wajib | pic, atasan_unit, PIC Partnership |
| T15 | `persetujuan_pimpinan` | `kajian` | penyetuju E | Catat `kembalikan` | wajib | PIC Partnership |
| T16 | `konfirmasi_mitra` | `brief_legal` | pic (divisi sama) | Konfirmasi mitra dicatat (tanggal, catatan) | — | PIC Partnership |
| T17 | `konfirmasi_mitra` | `kajian` | pic, partnership | Mitra mengubah pokok (P7); naikkan `siklus_persetujuan` | wajib | PIC Partnership |
| T18 | `konfirmasi_mitra` | `dibatalkan` | partnership | Mitra mundur | wajib | pic divisi |
| T19 | `brief_legal` | `cek_kelengkapan` | partnership | Brief lengkap (bagian 9); ada persetujuan `pimpinan` sah untuk siklus saat ini (kecuali `jalur_lama`; pengakhiran **tidak** dikecualikan, K18) | — | legal |
| T20 | `cek_kelengkapan` | `analisis_hukum` | legal (≠ pembuat) | PIC Legal ditugaskan | — | PIC Partnership |
| T21 | `cek_kelengkapan` | `brief_legal` | legal | — | wajib | PIC Partnership |
| T22 | `analisis_hukum` | `penyusunan_draf` | legal | Catatan analisis diisi; jenis dokumen final ditetapkan | — | — |
| T23 | `analisis_hukum` | `kajian` | legal | Isu hukum mengubah pokok (P7, perluasan); naikkan `siklus_persetujuan`. **Diputuskan 30 Nov 2026 (K7b):** boleh | wajib | PIC Partnership |
| T24 | `penyusunan_draf` | `konfirmasi_draf` | legal | Dokumen `draft` versi baru diunggah sejak masuk status ini | — | PIC Partnership, pic divisi |
| T25 | `konfirmasi_draf` | `negosiasi_mitra` | partnership (≠ pembuat) | Tahap `unit_draf` (pic divisi) dan `partnership_draf` tercatat `setuju` | — | — |
| T26 | `konfirmasi_draf` | `penyusunan_draf` | partnership, pic divisi | Draf belum sesuai. Diputuskan K15 | wajib | PIC Legal |
| T27 | `negosiasi_mitra` | `revisi_negosiasi` | partnership | Masukan/redline mitra diunggah (kategori `redline_mitra`) | — | PIC Legal |
| T28 | `revisi_negosiasi` | `negosiasi_mitra` | legal | Draf revisi diunggah; `putaran_negosiasi + 1` (belum disepakati) | — | PIC Partnership |
| T29 | `negosiasi_mitra` | `finalisasi` | partnership | Mitra menyetujui draf terakhir (tanggal dan bukti dicatat) | — | PIC Legal |
| T30 | `revisi_negosiasi` | `finalisasi` | legal | Legal menerima seluruh redline mitra tanpa perubahan, sehingga draf sudah disepakati | — | PIC Partnership |
| T31 | `negosiasi_mitra`, `revisi_negosiasi` | `kajian` | partnership | Perubahan pokok dari mitra menyimpang dari persetujuan awal (P7); naikkan `siklus_persetujuan` | wajib | penyetuju E, pic divisi |
| T32 | `finalisasi` | `konfirmasi_final` | legal | Dokumen `naskah_final` ada; catat persetujuan tahap `legal` | — | PIC Partnership, pic divisi, finance (bila bernilai) |
| T33 | `konfirmasi_final` | `persetujuan_final` | partnership (≠ pembuat) | Tahap `unit_final` (pic divisi) dan `partnership_final` tercatat `setuju`; bila bernilai, tahap `finance_final` (≠ pembuat) juga | — | penyetuju final |
| T34 | `konfirmasi_final` | `finalisasi` | partnership, pic divisi, finance | Naskah final belum sesuai. Diputuskan K15 | wajib | PIC Legal |
| T35 | `persetujuan_final` | `menunggu_ttd` | penyetuju final (bagian 10 butir 5; ≠ pembuat) | Catat persetujuan tahap `pimpinan_final` untuk siklus saat ini | — | PIC Partnership, pic divisi, legal |
| T36 | `persetujuan_final` | `finalisasi` | penyetuju final | Catat `kembalikan` tahap `pimpinan_final`. Diputuskan K15 | wajib | PIC Partnership, PIC Legal |
| T37 | `persetujuan_final` | `ditolak` | penyetuju final | Catat `tolak` tahap `pimpinan_final`. Diputuskan K15 | wajib | pic, atasan_unit, PIC Partnership |
| T38 | `menunggu_ttd` | `aktif` | legal | `jenis_permintaan = baru`; dokumen `final_ttd`; `nomor_kontrak`, `tanggal_ttd`, `tanggal_mulai`, `tanggal_berakhir`, `lokasi_arsip_asli` terisi. Membuka tugas serah terima (bagian 16) | — | pic divisi, PIC Partnership |
| T39 | `menunggu_ttd` | `selesai` | legal | `jenis_permintaan ≠ baru`; dokumen `final_ttd`; terapkan efek ke induk (bagian 4) | — | pic divisi, PIC Partnership |
| T40 | `menunggu_ttd` | `dibatalkan` | partnership | — | wajib | pic divisi, legal |
| T41 | `aktif` | `negosiasi_perpanjangan` | sistem | Otomatis saat berkas anak `perpanjangan` dibuat | — | legal, PIC Partnership |
| T42 | `aktif`, `negosiasi_perpanjangan` | `berakhir` | sistem (job harian) | Aturan lama tetap (auto-renew tidak ikut) | — | — |
| T43 | `aktif`, `negosiasi_perpanjangan` | `diputus` | sistem | Hanya lewat T39 berkas anak `pengakhiran` | — | pic divisi, legal |
| T44 | `negosiasi_perpanjangan` | `aktif` | sistem | Lewat T39 berkas anak `perpanjangan`, atau berkas anak ditolak/dibatalkan | — | pic divisi |
| T45 | `berakhir`, `diputus`, `ditolak`, `dibatalkan`, `selesai` | `arsip` | legal | — | — | — |

Catatan:

- Langkah A (penjajakan) dan 14 (pelaksanaan) **tidak** menjadi status. Formulir B mencatat status NDA; aplikasi menampilkan peringatan P5 (bagian 14).
- Semua langkah mundur dicatat sebagai `kembalikan` di `persetujuan` bila berasal dari titik keputusan, dan selalu di `riwayat_status`.
- Notifikasi dikirim ke **pemegang berkas yang ditugaskan** (bagian 7). Bila belum ada penugasan, ke semua pengguna aktif peran itu (perilaku lama).
- Isi notifikasi minimal: nomor registrasi, judul, status baru. Tanpa nilai dan tanpa alasan (alasan hanya di aplikasi).

---

## 7. Penugasan (bola di siapa)

1. Tabel baru `penugasan` (hanya INSERT): `kontrak_id, peran (partnership|legal), pengguna_id, ditugaskan_oleh, waktu`. Penugasan terbaru per peran yang berlaku.
2. PIC Partnership wajib ditugaskan di T05. PIC Legal wajib ditugaskan di T20. Head Partnership/Head Legal (`kepala`) dapat memindahkan penugasan dengan alasan.
3. `pic_nama` (teks bebas) diganti `pengusul_id` (akun pembuat usulan) untuk berkas baru. Data lama tetap tampil.
4. Setiap kontrak dalam proses menampilkan **pemegang berkas saat ini**: orang yang ditugaskan, atau peran bila belum ditugaskan.

---

## 8. Data usulan (Formulir A–J)

Tabel baru `usulan` (1:1 dengan `kontrak`). Kolom bertanda * wajib untuk T01.

| Bagian | Kolom |
|---|---|
| A. Pengusul | `pengusul_id`*, `jabatan_pengusul`*, `telepon_pengusul`, `tanggal_pengajuan` (otomatis saat T01) |
| B. Calon mitra | `counterparty_id`*; pada `counterparty` ditambah `jenis_mitra`* (perusahaan, instansi_pemerintah, lembaga_pendidikan_riset, ngo_yayasan, asosiasi, perorangan, lainnya), `alamat`, `situs_web`, `pic_mitra_nama`, `pic_mitra_jabatan`, `pic_mitra_kontak`; pada `usulan`: `status_hubungan`* (baru, pernah), `sumber_usulan`* (inisiatif_unit, penawaran_mitra, arahan_pimpinan), `status_nda`* (sudah_ada, belum_ada, tidak_diperlukan), `nda_nomor`, `nda_tanggal` |
| C. Jenis | `jenis_permintaan`*, `bentuk_dokumen_perkiraan`* (MoU, MoA, PKS, Addendum, belum_tahu), `kontrak_induk_id` (wajib bila bukan baru) |
| D. Latar belakang | `latar_belakang`*, `tujuan`*, `alasan_mitra` |
| E. Ruang lingkup | `kegiatan_utama`*, `kewajiban_kita`*, `kewajiban_mitra`*, `output_diharapkan`*, `pihak_internal_terlibat` |
| F. Manfaat dan nilai | `indikator_keberhasilan`*, `estimasi_nilai`, `arah_dana`* (perusahaan_bayar, mitra_bayar, bagi_hasil, tanpa_nilai), `kode_anggaran`, `skema_pembayaran`, `rencana_mulai`, `rencana_selesai` |
| G. Risiko | `risiko` (larik pilihan: data_pribadi, hki, eksklusivitas, nama_logo, pihak_ketiga, mitra_luar_negeri, terkait_pemerintah, tidak_ada)*, `catatan_risiko`, `target_mulai`, `tenggat_ttd`, `alasan_mendesak` |
| H. Lampiran | `lampiran` (larik pilihan: profil_mitra, legalitas_mitra, proposal_mitra, draf_mitra, dokumen_sebelumnya, anggaran, korespondensi); tiap butir yang dicentang wajib punya dokumen kategori `lampiran_usulan` |
| I. Atasan | Dicatat di `persetujuan` tahap `atasan` (pemberi, keputusan, tanggal, catatan) |
| J. Partnership | `nomor_registrasi`, `tanggal_diterima` (saat T03), PIC Partnership (dari `penugasan`), hasil seleksi (dari `persetujuan` tahap `seleksi`), `prioritas` (tinggi, sedang, rendah), alasan, `tindak_lanjut` |

Aturan data:

1. `arah_dana ≠ tanpa_nilai` atau `estimasi_nilai > 0` → usulan dianggap **bernilai** dan wajib lewat `review_finance` (T08).
2. Ada risiko selain `tidak_ada` → `tingkat_risiko` bawaan menjadi `tinggi` sebagai saran, dapat diubah Partnership saat kajian. **[TERBUKA]** pemetaan risiko ke tingkat.
3. Kontak PIC mitra adalah data pribadi pihak ketiga. Ikuti `SECURITY.md`; jangan dicatat di log atau dikirim lewat email.
4. `usulan` dapat diubah pembuat hanya saat `usulan_draft`. Bagian J hanya oleh Partnership.

---

## 9. Legal Brief Request

Templat resmi diterima 27 Nov 2026 dalam dua varian: **Legal Request Brief MoU** (9 slide) dan **Legal Request Brief MoA** (11 slide). Aplikasi menyimpan brief sebagai data terstruktur, bukan berkas presentasi.

### 9.1 Tabel dan varian

1. Tabel baru `legal_brief` (1:1 dengan `kontrak`; tiap pengiriman ulang ke Legal menyimpan salinan versi di `legal_brief_versi`, hanya INSERT).
2. Kolom `varian` (`mou`, `moa`) dipilih dari `bentuk_dokumen_perkiraan`: MoU → `mou`; MoA, PKS, Addendum → `moa`; "belum tahu" → Partnership memilih. **Diputuskan 27 Nov 2026:** PKS adalah istilah Bahasa Indonesia untuk MoA, dan Addendum (umumnya perubahan tanggal selesai atau termin pembayaran) juga memakai varian MoA.
3. Kolom `mode_legal` (`draft_baru`, `review`): Legal menyusun draf dari nol, atau mereviu draf dari mitra. Ini berbeda dari `jenis_permintaan` SOP (baru, addendum, perpanjangan, pengakhiran) dan keduanya disimpan. Bila `draf_mitra` dicentang di Formulir H, bawaan `review`.

### 9.2 Isian per bagian templat

| Bagian templat | MoU | MoA | Kolom di aplikasi | Diisi otomatis dari |
|---|---|---|---|---|
| Identitas permohonan | ✓ | ✓ | `requester_id`, `divisi_id`, `pic_kerjasama_id`, `mode_legal` | Pengusul, divisi kontrak, PIC Partnership |
| Data para pihak (nama badan, alamat, perwakilan, jabatan perwakilan) untuk Pihak Pertama dan Pihak Kedua | ✓ | ✓ | Tabel `brief_pihak` (`urutan`, `entitas_internal` atau `counterparty_id`, `nama`, `alamat`, `perwakilan_nama`, `perwakilan_jabatan`) | Counterparty dan PIC mitra (Formulir B); pihak internal dari master entitas |
| Latar belakang dan tujuan | ✓ | ✓ | `latar_belakang`, `tujuan` | Formulir D |
| Ruang lingkup | ✓ | ✓ | `ruang_lingkup`, `kegiatan_utama` | Formulir E |
| Peran para pihak | ✓ | — | Tabel `brief_peran` (`uraian`, `peran_pihak_pertama`, `peran_pihak_kedua`) | Formulir E (kewajiban kita, kewajiban mitra) |
| Gambaran alur kerja sama (kegiatan, alur, fungsi, termasuk pelaporan/evaluasi) | Slide pengantar | ✓ (gambar) | Tabel `brief_alur` (`urutan`, `pihak`, `kegiatan`, `keterangan`) dan/atau tautan gambar (dokumen kategori `alur_kerjasama`) | — |
| Jangka waktu (rencana efektif mulai, mulai–selesai, opsi perpanjangan, periode evaluasi/perpanjangan, target implementasi) | ✓ | ✓ | `rencana_efektif`, `jangka_mulai`, `jangka_selesai`, `opsi_perpanjangan`, `periode_evaluasi`, `target_implementasi` | Formulir F dan G |
| Mekanisme pembiayaan (ToP) per jenis: konstruksi, pengadaan, jasa, lainnya; tiap termin: nama termin, persentase atau nilai, persyaratan | — | ✓ | Tabel `brief_termin` (`jenis_pekerjaan`, `urutan`, `termin`, `persentase`, `nilai`, `persyaratan`) | Formulir F (skema pembayaran) sebagai teks awal |
| Kesepakatan/ketentuan khusus (judul klausul, isi untuk Pihak Pertama, isi untuk Pihak Kedua, boleh N/A) | ✓ | ✓ | Tabel `brief_klausul` (`judul`, `isi_pihak_pertama`, `isi_pihak_kedua`) | Formulir G (eksklusivitas, HKI, pihak ketiga) sebagai saran judul |
| Dokumen pendukung (MoU: notulen rapat; MoA: proposal, quotation/RAB, dokumen kerja sama sebelumnya) | ✓ | ✓ | Dokumen kategori `lampiran_usulan` yang ditautkan ke brief | Lampiran Formulir H |

### 9.3 Aturan brief

1. Saat masuk `brief_legal`, semua kolom yang punya sumber diisi otomatis dari Formulir dan dapat disunting Partnership.
2. Syarat lengkap untuk T19:
   - identitas lengkap, dua pihak lengkap, latar belakang, tujuan, ruang lingkup, jangka waktu (mulai dan selesai);
   - varian MoU: minimal satu baris peran para pihak;
   - varian MoA: minimal satu langkah alur kerja sama (atau gambar alur), dan bila usulan bernilai, minimal satu termin pembayaran;
   - bukti persetujuan pimpinan sah untuk siklus saat ini (tidak ada di templat, ditambahkan aplikasi sesuai SOP tahap 2);
   - lampiran wajib dari Formulir H tersedia.
3. Templat menyebut "Nama Requester/User" dan "Isi/Usulan User", sedangkan SOP tahap 2 menyebut Partnership yang mengisi brief. Aplikasi mengikuti SOP dan Alur Lengkap (tahap 2: "Partnership — Isi Legal Brief Request"): **Partnership pemilik brief**; Unit Pengusul boleh melihat dan memberi catatan. **Diputuskan 30 Nov 2026 (K17).**
4. Nilai dan persentase termin mengikuti aturan visibilitas nilai (bagian 2 butir 4): tidak terlihat oleh PIC lain dan Auditor.
5. Isi klausul khusus dan termin tidak dicatat di log atau dikirim lewat email.
6. Brief dapat diekspor ke format yang menyerupai templat (MoU/MoA) agar Legal tetap bisa bekerja dengan bentuk yang dikenal. Ekspor dicatat di audit log.

## 10. Persetujuan dan perubahan pokok

1. Tabel `persetujuan` ditambah tahap: `atasan`, `seleksi`, `finance`, `pimpinan`, `unit_draf`, `partnership_draf`, `legal`, `unit_final`, `finance_final`, `partnership_final`, `pimpinan_final`, dan keputusan `setuju`, `kembalikan`, `tolak`. Tabel tetap hanya INSERT.
2. Kolom baru `kontrak.siklus_persetujuan` (mulai 1) dan `persetujuan.siklus`. Persetujuan hanya sah untuk siklus yang sama.
3. **Kolom pokok:** `counterparty_id`, `ruang_lingkup` dan bagian E, `estimasi_nilai`/`nilai_kontrak`, `rencana_mulai`, `rencana_selesai`, `tanggal_mulai`, `tanggal_berakhir`, `jenis_permintaan`.
4. Setelah T13 (persetujuan pimpinan), kolom pokok **terkunci** untuk semua peran. Perubahan hanya lewat T17, T23, atau T31 yang menaikkan `siklus_persetujuan` dan mengembalikan berkas ke `kajian`. **[TERBUKA]** ambang perubahan nilai yang dianggap pokok (usulan bawaan: setiap perubahan).
5. Persetujuan pimpinan (E dan 11, P8) mengikuti **matriks kewenangan** di `pengaturan`: daftar rentang nilai → penyetuju (Head Partnership atau Direksi, sesuai bagan Alur Awal Kerja Sama). **Diputuskan 27 Nov 2026:** (K4) **Head Partnership dan Direksi sama-sama boleh menyetujui**, tanpa batas nilai. Matriks kewenangan per nilai tidak dibangun sekarang; bila kelak dibutuhkan, simpan di `pengaturan`. Ambang lama `ambang_direksi` tidak lagi dipakai untuk melompati tahap E (SOP: tanpa persetujuan tertulis, tidak diteruskan ke Legal). **Diputuskan 30 Nov 2026 (K13):** penyetuju tahap E **dan** 11 adalah Head Partnership dan Direksi (berlaku sama dengan K4), disimpan di pengaturan `penyetuju_pimpinan` dan `penyetuju_final`.
6. **Aksi konfirmasi** (bukan transisi): di `konfirmasi_draf` dan `konfirmasi_final`, pic divisi, Partnership, dan Finance (bila bernilai, hanya `konfirmasi_final`) masing-masing mencatat `setuju` atau catatan perbaikan lewat endpoint konfirmasi. Konfirmasi hanya sah untuk versi naskah yang sedang berlaku; unggahan versi baru membatalkan konfirmasi sebelumnya.
7. Persetujuan naskah final (`pimpinan_final`) hanya sah bila persetujuan awal (`pimpinan`) ada pada siklus yang sama.

---

## 11. SLA dan eskalasi

1. Target per kelompok SLA disimpan di `pengaturan` (tidak di-hardcode). Nilai bawaan dari Alur Lengkap slide 5 (usulan awal, dipakai sebagai bawaan per K16):

| Kelompok | Langkah | Target bawaan |
|---|---|---|
| `seleksi` | C | 3 hari kerja |
| `kajian_persetujuan` | D–E | 5 hari kerja |
| `brief` | 1–2 | 2 hari kerja |
| `cek_kelengkapan` | 3 | 1 hari kerja |
| `analisis` | 4 | 3 hari kerja |
| `draf` | 5 | 5 hari kerja |
| `konfirmasi_draf` | 6 | 3 hari kerja |
| `negosiasi` | 7–8 | 5 hari kerja **per putaran** |
| `finalisasi` | 9–10 | 3 hari kerja |
| `persetujuan_final` | 11 | 2 hari kerja |
| `ttd` | 12 | Sampai `tanggal_jadwal_ttd` yang diisi Partnership |
| `serah_terima` | 13 | 5 hari kerja sejak `aktif` |
| `atasan` | B | **Tanpa tenggat** (K2, 30 Nov 2026): tidak dipantau SLA dan tidak dieskalasi |
| `konfirmasi_mitra` | F | **Tanpa tenggat** (K2b, 30 Nov 2026) |

2. **Hari kerja** = Senin–Jumat dikurangi tabel baru `hari_libur` (dikelola Legal atau Partnership), zona Asia/Jakarta. **Diputuskan 30 Nov 2026** (K1): semua target dalam hari kerja, mengikuti Alur Lengkap.
3. **Jam SLA** mulai saat berkas masuk status pertama kelompoknya (dibaca dari `riwayat_status`). Berpindah antar status dalam kelompok yang sama tidak mereset jam. Pengecualian: kelompok `negosiasi` memulai jam baru di setiap putaran (setiap masuk `negosiasi_mitra`).
4. Pengembalian ke kelompok sebelumnya lalu masuk lagi = **jam baru** (P1). Jam lama tetap tercatat untuk laporan.
5. Bidang turunan (tidak disimpan): `masuk_kelompok_pada`, `tenggat_sla`, `hari_kerja_berjalan`, `sisa_hari_kerja`, `status_sla` (`tepat_waktu`, `jatuh_tempo_hari_ini`, `terlambat`). Dihitung di modul logika tunggal yang diuji.
6. **Eskalasi** oleh job harian 07:00 WIB, idempoten lewat tabel baru `eskalasi_sla` (unik per `kontrak_id`, `riwayat_status_id` masuk kelompok, `tingkat`):
   - Tingkat 1, hari jatuh tempo: pengingat ke pemegang berkas.
   - Tingkat 2, terlambat ≥ `eskalasi_hari_tingkat2` (**2 hari kerja**, K3): atasan per peran (K11): untuk Unit Pengusul = `atasan_unit` divisi itu; untuk Partnership dan Legal = `kepala` peran itu; untuk Finance dan Pimpinan = Head Partnership.
   - Tingkat 3, terlambat ≥ `eskalasi_hari_tingkat3` (**9 hari kerja**, K3): Head Partnership atau Head Legal (`kepala`).
   - Untuk kelompok milik Unit atau Pimpinan, tingkat 3 dikirim ke Head Partnership.
   - **Diputuskan 30 Nov 2026 (K3):** tingkat 2 = terlambat 2 hari kerja, tingkat 3 = terlambat 9 hari kerja. Angka tetap di `pengaturan`.
7. Eskalasi masuk ke notifikasi aplikasi dan ringkasan email harian yang sudah ada (satu email per penerima per hari, tanpa nilai).

---

## 12. Dokumen

1. Kategori ditambah: `formulir_usulan` (opsional, bila ada versi tanda tangan basah), `lampiran_usulan`, `alur_kerjasama`, `redline_mitra`, `berita_serah_terima`, `nota_kajian`, `bukti_persetujuan`, `legal_brief`, `nda`, `naskah_final`, `salinan_distribusi`. Kategori lama tetap.
2. Syarat lama "minimal satu dokumen `draft` sebelum diajukan ke Legal" **dihapus**. Dokumen `draft` kini dibuat Legal di tahap 5 (T24).
3. Kolom baru di `kontrak`: `lokasi_arsip_asli` (teks, wajib untuk T38/T39), `tanggal_distribusi_salinan`, `tanggal_jadwal_ttd`, `putaran_negosiasi`.
4. Hak buka dokumen per kategori: Partnership boleh semua; Unit Pengusul tidak boleh `nota_kajian` dan `bukti_persetujuan` yang memuat nilai bila aturan visibilitas nilai (bagian 2 butir 4) memutuskan demikian.

---

## 13. Migrasi data lama

1. Migrasi skema hanya ditambahkan di akhir daftar `MIGRASI` di `server/db.js`. Migrasi lama tidak diubah.
2. Pemetaan status (**Diputuskan 30 Nov 2026, K8:** pemetaan ini tetap berlaku; kontrak lama yang sudah `aktif` tetap "Masih Berlaku" dan otomatis menjadi "Masa Tenggang" saat memasuki hari perpanjangan, lihat bagian 17). Tetap dijalankan dry run di salinan database sebelum produksi:

| Status lama | Status baru | Catatan |
|---|---|---|
| `draft` | `usulan_draft` | Data Formulir kosong; ditandai `data_usulan_belum_lengkap` |
| `review_legal` | `analisis_hukum` | Dianggap sudah lolos persetujuan pimpinan secara manual; ditandai `jalur_lama = ya` |
| `review_finance` | `konfirmasi_final` | Sudah lewat Legal di alur lama; konfirmasi final dan persetujuan final tetap dijalankan; `jalur_lama = ya` |
| `persetujuan_direksi` | `persetujuan_final` | Sama; `jalur_lama = ya` |
| lainnya | tetap | — |

3. Berkas `jalur_lama = ya` dikecualikan dari syarat bukti persetujuan pimpinan di T19 dan dari laporan kepatuhan SLA.
4. Setiap perubahan status karena migrasi dicatat di `riwayat_status` dengan pelaku sistem dan catatan "Migrasi alur SOP".
5. **Jalur inventaris:** kontrak lama yang sudah ditandatangani (inventarisasi data, `CLAUDE.md` bagian 12) dapat dibuat Legal langsung di `menunggu_ttd` dengan `jenis_permintaan = baru` dan `jalur_lama = ya`, lalu diaktifkan lewat T38. Kontrak inventaris yang sudah berjalan tetap wajib serah terima (bagian 16) bila PIC pelaksana belum tercatat. Ini satu-satunya pengecualian titik masuk.

---

## 14. Tampilan

1. Detail kontrak menampilkan **garis waktu empat tahap** (A–F, 1–5, 6–12, 13–17) dengan putaran negosiasi: tahap selesai, tahap berjalan beserta pemegang berkas dan status SLA, tahap berikutnya.
2. Tombol aksi hanya untuk transisi yang sah bagi peran, status, dan penugasan pengguna. Server tetap memeriksa.
3. Dashboard per peran menampilkan antrean "menunggu saya" berurut keterlambatan SLA.
4. Dashboard Partnership: corong usulan (masuk, lolos seleksi, disetujui awal, disetujui final, ditandatangani, ditolak), kepatuhan SLA per kelompok, berkas terlambat, serah terima tertunda, laporan triwulan terlambat.
5. Formulir usulan berupa form bertahap A–H dengan simpan draf, mengikuti urutan dan istilah Formulir.
6. Peringatan P4 tampil di detail selama status sebelum `aktif`: "Belum boleh ditandatangani, menjanjikan nilai, atau dilaksanakan."
7. Peringatan P5 tampil bila `status_nda = belum_ada` dan risiko memuat data sensitif.

---

## 15. Tes wajib

1. Setiap baris T01–T45: transisi sah lulus; pelaku salah ditolak 403; status salah ditolak 409; alasan wajib ditolak bila kosong.
2. Four-eyes di T03, T05, T11, T13, T20, T25, T33, T35, dan pada aksi konfirmasi Finance.
3. Isolasi divisi untuk `pic` dan `atasan_unit` di semua endpoint baru.
4. Nomor registrasi: unik di bawah permintaan bersamaan, urut per tahun, tidak berubah.
5. Siklus persetujuan: persetujuan siklus lama tidak sah setelah T17/T23/T31; kolom pokok terkunci setelah T13; `pimpinan_final` tanpa `pimpinan` di siklus sama ditolak.
6. Konfirmasi: unggahan versi naskah baru membatalkan konfirmasi lama; T25/T33 ditolak bila konfirmasi kurang.
7. SLA: batas hari kerja (Jumat → Senin, hari libur, tengah malam WIB), reset jam setelah pengembalian, kelompok gabungan tidak mereset, putaran negosiasi mereset.
8. Eskalasi: job dua kali tidak mengirim ganda; tingkat naik sesuai hari; penerima benar.
9. Berkas anak: efek perpanjangan, addendum, pengakhiran pada induk dalam satu transaksi; induk kembali `aktif` bila anak ditolak; pengakhiran masuk di `kajian` dan wajib lewat persetujuan awal (E) sebelum `brief_legal` (K18).
10. Tahap IV: serah terima wajib dalam 5 hari kerja; jadwal laporan triwulanan terbentuk; laporan terlambat memicu pengingat; pengingat H-120 ke Partnership (K20).
11. Migrasi: pemetaan status lama benar dan tercatat di riwayat.
12. Data uji fiktif saja.

---

## 16. Pelaksanaan dan pemantauan (Tahap IV, langkah 13–17)

1. **Serah terima (13).** Saat T38, aplikasi membuat tugas serah terima untuk PIC Partnership dengan tenggat 5 hari kerja (kelompok SLA `serah_terima`). Tabel baru `serah_terima` (1:1 dengan kontrak): `pic_pelaksana_id` (pengguna `pic` divisi kontrak, wajib, P9), `ringkasan_kewajiban`, `jadwal_laporan` (bawaan `triwulanan`), `diserahkan_oleh`, `diserahkan_pada`, `diterima_pada` (konfirmasi PIC pelaksana). Dokumen kategori `berita_serah_terima` opsional.
2. **Tonggak dan kewajiban.** Memakai tabel `kewajiban_milestone` dari model data `CLAUDE.md` bagian 6 (`deskripsi`, `tanggal_target`, `status`, `penanggung_jawab`), diisi saat serah terima. Tonggak yang lewat tanggal tanpa status selesai masuk antrean Partnership.
3. **Laporan berkala (15).** Tabel baru `laporan_berkala`: `kontrak_id`, `periode` (mis. 2027-T1), `tenggat`, `capaian`, `kendala`, `perubahan`, `dokumen_id` (kategori `laporan`), `dikirim_oleh`, `dikirim_pada`, `status` (`belum`, `dikirim`, `ditinjau`, `perlu_tindak_lanjut`). Jadwal dibuat otomatis tiap 90 hari (triwulan) dari `tanggal_mulai`. **Diputuskan 30 Nov 2026 (K19, K19b):** tenggat tiap laporan = hari ke-90 periodenya, dan laporan terakhir bertenggat **H-90 sebelum `tanggal_berakhir`** agar menjadi bahan keputusan lanjutan (butir 6). Isi wajib: capaian, kendala, perubahan.
4. **Pemantauan (16).** Partnership meninjau laporan (`ditinjau` atau `perlu_tindak_lanjut` dengan catatan). Penanda `sengketa` pada kontrak memberi tahu PIC Legal. Laporan terlambat mengikuti eskalasi bagian 11 dengan PIC pelaksana sebagai pemegang berkas.
5. **Pengingat masa berlaku (17).** **Diputuskan 30 Nov 2026 (K20):** hitung mundur paling awal **120 hari** sebelum berakhir. Partnership ditambahkan sebagai penerima pada tingkat H-120 (CHECK `peran_penerima` diperluas dengan `partnership`); tingkat H-60/30/7 tetap. Validasi: `aturan_reminder.hari_sebelum` maksimal 120, termasuk untuk kontrak `perpanjangan_otomatis` (aturan 4 "reminder lebih awal" dibatasi 120 hari). Pengingat H-90 di Alur Lengkap diganti H-120.
6. **Keputusan lanjutan (17).** Dari pengingat, Partnership mencatat rencana PIC: `perpanjangan`, `perubahan`, `pengakhiran`, atau `dibiarkan_berakhir`. Perpanjangan/perubahan membuka Formulir baru untuk Unit Pengusul; pengakhiran membuat berkas anak di `kajian` dan lewat persetujuan awal (bagian 4, K18).
7. Unit tidak dapat mengubah tanggal berakhir, termin, atau status kontrak aktif secara langsung (P10); semua lewat berkas anak.

---

## 17. Klasifikasi masa berlaku (K8, K8b, diputuskan 30 Nov 2026)

Menggantikan `CLAUDE.md` bagian 7 aturan 3 (empat warna lama) untuk kontrak `aktif` dan `negosiasi_perpanjangan`. Dihitung otomatis dari `sisa_hari = tanggal_berakhir − hari ini` (hari kalender), tidak diisi manual.

| Sisa hari | Label | Warna |
|---|---|---|
| > 120 | Masih Berlaku | hijau |
| 91–120 | Masa Tenggang | kuning |
| 61–90 | Masa Tenggang | kuning-oranye (transisi) |
| 31–60 | Masa Tenggang | oranye |
| 1–30 | Masa Tenggang | merah |
| ≤ 0 | Berakhir | merah tua (status `berakhir` oleh job harian seperti sekarang) |

1. Batas hari (120, 90, 60, 30) disimpan di `pengaturan`, tidak di-hardcode. Hitung mundur dimulai paling awal H-120 (K20).
2. `tanggal_batas_notice` tetap dipakai untuk pengingat (aturan 2), tetapi tidak menggeser warna.
3. Label dan tingkat warna adalah bidang turunan (tidak disimpan), dihitung di modul logika tunggal (`hitung()` di `server/logika.js`) dan dipakai dashboard, daftar, dan detail. Warna selalu disertai teks label dan sisa hari (tidak hanya warna, demi aksesibilitas).
4. Kartu dashboard "segera berakhir (≤ 90 hari)" diganti "Masa Tenggang" dengan rincian per tingkat warna.
5. Tingkat warna sejalan dengan reminder bertingkat H-120/60/30/7; tidak ada pengingat di luar H-120.
