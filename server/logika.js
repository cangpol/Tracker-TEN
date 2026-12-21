// Satu-satunya tempat logika masa berlaku dan transisi status (BREAKDOWN bagian 4 dan 6).

export const STATUS = [
  'draft', 'review_legal', 'review_finance', 'persetujuan_direksi', 'menunggu_ttd',
  'aktif', 'negosiasi_perpanjangan', 'berakhir', 'diputus', 'dibatalkan', 'ditolak', 'arsip',
];

const PANTAU = ['aktif', 'negosiasi_perpanjangan'];

// 'berakhir' hanya oleh job sistem; negosiasi -> aktif hanya lewat perpanjangan.
export const TRANSISI = {
  draft: ['review_legal', 'dibatalkan'],
  // 'ditolak' = keputusan negatif penyetuju tahap itu (final; usulan baru = kontrak baru). 'dibatalkan' = ditarik pengusul.
  review_legal: ['draft', 'review_finance', 'persetujuan_direksi', 'menunggu_ttd', 'ditolak', 'dibatalkan'],
  review_finance: ['review_legal', 'persetujuan_direksi', 'menunggu_ttd', 'ditolak', 'dibatalkan'],
  persetujuan_direksi: ['menunggu_ttd', 'review_legal', 'ditolak', 'dibatalkan'],
  menunggu_ttd: ['aktif', 'dibatalkan'],
  aktif: ['negosiasi_perpanjangan', 'diputus'],
  negosiasi_perpanjangan: [],
  berakhir: ['arsip'],
  diputus: ['arsip'],
  dibatalkan: ['arsip'],
  ditolak: ['arsip'],
  arsip: [],
};

const WAJIB_ALASAN = new Set(['draft', 'dibatalkan', 'diputus', 'review_legal', 'ditolak']);

export const AMBANG_BAWAAN = { kuning: 180, oranye: 90, direksi: 0 };

/** Tanggal hari ini menurut Asia/Jakarta, format YYYY-MM-DD. */
export function hariIni(sekarang = new Date()) {
  return sekarang.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

const ms = (t) => Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10));

/** Selisih hari kalender a - b. */
export const selisihHari = (a, b) => Math.round((ms(a) - ms(b)) / 86400000);

export function tambahHari(tanggal, n) {
  return new Date(ms(tanggal) + n * 86400000).toISOString().slice(0, 10);
}

// shortcut: batas 30 dan 60 hari untuk tampilan "radar" tetap di kode; 90/180 dari pengaturan. Pindah ke pengaturan bila perlu diubah.
/** Kelompok sisa hari untuk radar masa berlaku. */
export function rentang(amb = AMBANG_BAWAAN) {
  const batas = [0, 30, 60, amb.oranye, amb.kuning];
  const label = ['Sudah lewat', `1–30 hari`, `31–60 hari`, `61–${amb.oranye} hari`, `${amb.oranye + 1}–${amb.kuning} hari`, `> ${amb.kuning} hari`];
  const tingkat = ['merah', 'oranye', 'oranye', 'oranye', 'kuning', 'hijau'];
  return label.map((l, i) => ({
    id: ['lewat', '30', '60', '90', '180', 'aman'][i], label: l, tingkat: tingkat[i],
    min: i === 0 ? -Infinity : batas[i - 1] + 1, max: i < batas.length ? batas[i] : Infinity,
  }));
}
const rentangDari = (sisa, amb) => rentang(amb).find((r) => sisa >= r.min && sisa <= r.max).id;

/** Bidang turunan: tidak disimpan di database. */
export function hitung(k, hari, amb = AMBANG_BAWAAN) {
  const kosong = {
    progres_masa: null, rentang: null,
    sisa_hari: null, tanggal_batas_notice: null, tingkat: null,
    mendekati_berakhir: false, notice_terlewat: false, perlu_konfirmasi_auto_renew: false,
  };
  if (!k.tanggal_berakhir) return kosong;
  const sisa = selisihHari(k.tanggal_berakhir, hari);
  const batasNotice = tambahHari(k.tanggal_berakhir, -k.masa_pemberitahuan_hari);
  const dipantau = PANTAU.includes(k.status);
  let tingkat = null;
  if (dipantau) {
    tingkat = sisa <= 0 ? 'merah' : sisa <= amb.oranye ? 'oranye' : sisa <= amb.kuning ? 'kuning' : 'hijau';
  }
  const total = k.tanggal_mulai ? selisihHari(k.tanggal_berakhir, k.tanggal_mulai) : 0;
  return {
    // Porsi masa kontrak yang sudah berjalan (0..1), untuk bar progres di detail.
    progres_masa: total > 0 ? Math.min(1, Math.max(0, selisihHari(hari, k.tanggal_mulai) / total)) : null,
    rentang: dipantau ? rentangDari(sisa, amb) : null,
    sisa_hari: sisa,
    tanggal_batas_notice: batasNotice,
    tingkat,
    mendekati_berakhir: dipantau && sisa > 0 && sisa <= amb.oranye,
    notice_terlewat: dipantau && k.masa_pemberitahuan_hari > 0 && selisihHari(batasNotice, hari) < 0,
    perlu_konfirmasi_auto_renew: dipantau && !!k.perpanjangan_otomatis && sisa <= 0,
  };
}

// ---------- SLA dalam hari kerja (ATURAN_ALUR_SOP bagian 11 butir 1-5) ----------

/** Hari kerja = Senin-Jumat yang tidak ada di `libur` (Set berisi YYYY-MM-DD). */
const hariKerja = (tanggal, libur) => {
  const hari = new Date(ms(tanggal)).getUTCDay();
  return hari !== 0 && hari !== 6 && !libur.has(tanggal);
};

/** Hari kerja ke-n SETELAH `tanggal` (hari masuk tidak dihitung). */
export function tambahHariKerja(tanggal, n, libur) {
  let t = tanggal;
  for (let sisa = n; sisa > 0;) {
    t = tambahHari(t, 1);
    if (hariKerja(t, libur)) sisa -= 1;
  }
  return t;
}

/** Jumlah hari kerja pada rentang (dari, sampai]; 0 bila sampai <= dari. */
export function jumlahHariKerja(dari, sampai, libur) {
  let n = 0;
  for (let t = tambahHari(dari, 1); t <= sampai; t = tambahHari(t, 1)) if (hariKerja(t, libur)) n += 1;
  return n;
}

// Status yang selalu memulai jam baru walau status sebelumnya satu kelompok: tiap putaran negosiasi dihitung sendiri.
const AWAL_PUTARAN = new Set(['negosiasi_mitra']);

const TANPA_SLA = {
  kelompok_sla: null, masuk_kelompok_pada: null, tenggat_sla: null, hari_kerja_berjalan: null, sisa_hari_kerja: null, status_sla: null,
};

/**
 * Bidang SLA turunan (tidak disimpan).
 * `riwayat` = baris riwayat_status satu kontrak, terlama dulu. `aturan` = { target, kelompok, libur } dari pengaturan dan hari_libur.
 * Tanpa catatan masuk ke status sekarang, SLA dikosongkan daripada ditebak.
 */
export function hitungSla(status, riwayat, { target, kelompok, libur }, hari) {
  const grup = kelompok[status];
  if (!grup) return TANPA_SLA;
  let i = riwayat.length - 1;
  if (riwayat[i]?.status_baru !== status) return { ...TANPA_SLA, kelompok_sla: grup };
  while (i > 0 && !AWAL_PUTARAN.has(riwayat[i].status_baru) && kelompok[riwayat[i - 1].status_baru] === grup) i -= 1;
  const masuk = new Date(riwayat[i].waktu);
  const tglMasuk = hariIni(masuk);
  const dasar = { ...TANPA_SLA, kelompok_sla: grup, masuk_kelompok_pada: masuk.toISOString(), hari_kerja_berjalan: jumlahHariKerja(tglMasuk, hari, libur) };
  if (!target[grup]) return dasar; // kelompok tanpa tenggat
  const tenggat = tambahHariKerja(tglMasuk, target[grup], libur);
  const lewat = hari > tenggat;
  return {
    ...dasar,
    tenggat_sla: tenggat,
    // Negatif = hari kerja terlambat. 0 saat terlambat berarti belum ada hari kerja berlalu sejak tenggat (mis. akhir pekan).
    sisa_hari_kerja: lewat ? 0 - jumlahHariKerja(tenggat, hari, libur) : jumlahHariKerja(hari, tenggat, libur),
    status_sla: lewat ? 'terlambat' : hari === tenggat ? 'jatuh_tempo_hari_ini' : 'tepat_waktu',
  };
}

/** Kembalikan pesan error (string) bila transisi tidak sah, atau null bila boleh. */
export function cekTransisi(k, ke, catatan, amb = AMBANG_BAWAAN) {
  if (!(TRANSISI[k.status] || []).includes(ke)) {
    return `Transisi dari "${k.status}" ke "${ke}" tidak diizinkan.`;
  }
  // Alasan wajib untuk pengembalian/pembatalan/pemutusan; mengajukan draf ke Legal tidak butuh alasan.
  if (WAJIB_ALASAN.has(ke) && k.status !== 'draft' && !String(catatan || '').trim()) return 'Alasan wajib diisi.';
  if (k.status === 'draft' && ke === 'dibatalkan' && !String(catatan || '').trim()) return 'Alasan wajib diisi.';
  if (k.status === 'draft' && ke === 'review_legal') {
    const kurang = ['judul', 'jenis_dokumen', 'counterparty_id', 'divisi_id', 'ruang_lingkup'].filter((f) => !k[f]);
    if (kurang.length) return `Lengkapi dulu: ${kurang.join(', ')}.`;
    if (!k.punya_draft) return 'Tambahkan minimal satu dokumen kategori draft sebelum diajukan ke Legal.';
  }
  // Routing persetujuan menurut nilai dan risiko (BREAKDOWN bagian 4). Hanya berlaku untuk langkah maju.
  const tujuan = { review_legal: tujuanSetelahLegal, review_finance: tujuanSetelahFinance }[k.status];
  if (tujuan && ['review_finance', 'persetujuan_direksi', 'menunggu_ttd'].includes(ke) && ke !== tujuan(k, amb)) {
    return `Kontrak ini harus melalui tahap ${LABEL_TAHAP[tujuan(k, amb)]} berikutnya.`;
  }
  if (ke === 'aktif') {
    const kurang = ['nomor_kontrak', 'tanggal_ttd', 'tanggal_mulai', 'tanggal_berakhir'].filter((f) => !k[f]);
    if (!k.punya_final) return 'Status Aktif butuh dokumen final bertanda tangan (kategori final_ttd).';
    if (kurang.length) return `Status Aktif butuh data lengkap: ${kurang.join(', ')}.`;
  }
  return null;
}

const LABEL_TAHAP = { review_finance: 'Review Finance', persetujuan_direksi: 'Persetujuan Direksi', menunggu_ttd: 'Menunggu TTD' };

/** Aturan matriks kewenangan (DoA) yang cocok dengan kontrak. Kosong/null pada aturan = berlaku untuk semua. */
export const aturanCocok = (k, a) => {
  const nilai = Number(k.nilai_kontrak) || 0;
  return a.aktif !== false && (!a.jenis_dokumen || a.jenis_dokumen === k.jenis_dokumen) && (!a.risiko || a.risiko === k.tingkat_risiko)
    && nilai >= Number(a.nilai_min || 0) && (a.nilai_maks == null || nilai < Number(a.nilai_maks));
};
const dariAturan = (k, amb, kolom) => !!amb?.kewenangan?.some((a) => a[kolom] && aturanCocok(k, a));

/** Finance wajib bila kontrak bernilai. Matriks kewenangan hanya menambah syarat, tidak pernah menghapus aturan dasar. */
export const perluFinance = (k, amb = AMBANG_BAWAAN) => Number(k.nilai_kontrak) > 0 || dariAturan(k, amb, 'wajib_finance');

/** Direksi wajib bila nilai >= ambang (0 = ambang nonaktif) atau risiko tinggi. */
export const perluDireksi = (k, amb = AMBANG_BAWAAN) =>
  k.tingkat_risiko === 'tinggi' || (amb.direksi > 0 && Number(k.nilai_kontrak) >= amb.direksi) || dariAturan(k, amb, 'wajib_direksi');

export const tujuanSetelahLegal = (k, amb) => (perluFinance(k, amb) ? 'review_finance' : perluDireksi(k, amb) ? 'persetujuan_direksi' : 'menunggu_ttd');
export const tujuanSetelahFinance = (k, amb) => (perluDireksi(k, amb) ? 'persetujuan_direksi' : 'menunggu_ttd');

/** Hasil job harian: kontrak yang harus menjadi 'berakhir' (auto-renew butuh konfirmasi Legal, tidak ikut). */
export const harusBerakhir = (k, hari) =>
  PANTAU.includes(k.status) && !!k.tanggal_berakhir && !k.perpanjangan_otomatis && selisihHari(k.tanggal_berakhir, hari) <= 0;

/** Tanggal pemicu aturan reminder untuk kontrak ini, atau null bila aturan tidak berlaku (BREAKDOWN bagian 7). */
export function tanggalPicu(k, aturan) {
  if (!k.tanggal_berakhir) return null;
  if (aturan.acuan === 'notice' && !(k.masa_pemberitahuan_hari > 0)) return null;
  const acuan = aturan.acuan === 'notice' ? tambahHari(k.tanggal_berakhir, -k.masa_pemberitahuan_hari) : k.tanggal_berakhir;
  return tambahHari(acuan, -aturan.hari_sebelum);
}

/** Transisi yang tersedia menurut tabel status DAN routing persetujuan (nilai/risiko). */
export function transisiTersedia(k, amb = AMBANG_BAWAAN) {
  const tujuan = { review_legal: tujuanSetelahLegal, review_finance: tujuanSetelahFinance }[k.status];
  return (TRANSISI[k.status] || []).filter(
    (ke) => !(tujuan && ['review_finance', 'persetujuan_direksi', 'menunggu_ttd'].includes(ke) && ke !== tujuan(k, amb)),
  );
}
