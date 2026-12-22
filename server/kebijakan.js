// Kebijakan operasional yang tadinya hanya bisa diubah lewat database. Tiap kunci punya pemilik: gerbang kepatuhan dan tenggat
// persetujuan ditetapkan Direksi; angka pelindungan data pribadi oleh pengelola PDP (Legal). Semua perubahan butuh MFA segar dan tercatat.
import { tolak } from './umum.js';
import { boleh } from './akses.js';
import { stepUp } from './mfa.js';

const bulat = (min, max) => (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) tolak(`Nilai harus bilangan bulat ${min}–${max}.`);
  return String(n);
};
const logika = (v) => {
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (v === '1' || v === '0') return v;
  return tolak('Nilai harus ya atau tidak.');
};
const tingkatEskalasi = (v) => {
  const a = String(v).split(',').map((x) => x.trim()).filter(Boolean).map(Number);
  if (!a.length || a.length > 3 || a.some((n) => !Number.isInteger(n) || n < 1 || n > 30) || a.some((n, i) => i && n <= a[i - 1])) tolak('Isi 1–3 angka hari kerja (1–30) yang menaik, dipisah koma. Contoh: 1,3,5.');
  return a.join(',');
};

export const KEBIJAKAN = {
  wajib_pernyataan_konflik: { label: 'Wajib pernyataan konflik kepentingan', tipe: 'logika', izin: 'kelola_kebijakan', cek: logika, ket: 'Penyetuju wajib menyatakan tidak ada konflik kepentingan saat memberi persetujuan.' },
  wajib_data_penandatanganan: { label: 'Wajib data penandatanganan sebelum Aktif', tipe: 'logika', izin: 'kelola_kebijakan', cek: logika, ket: 'Kontrak tidak bisa Aktif tanpa penandatangan, dasar kewenangan, e-meterai, dan arsip asli yang lengkap.' },
  persetujuan_kedaluwarsa_hari: { label: 'Kedaluwarsa persetujuan (hari)', tipe: 'angka', izin: 'kelola_kebijakan', cek: bulat(0, 365), ket: 'Kontrak yang tertahan lebih lama sejak persetujuan terakhir dikembalikan ke Review Legal. 0 = mati.' },
  eskalasi_hari_kerja_terlambat: { label: 'Tingkat eskalasi SLA (hari kerja terlambat)', tipe: 'teks', izin: 'kelola_kebijakan', cek: tingkatEskalasi, ket: 'Hari kerja keterlambatan untuk eskalasi tingkat 1, 2, dan 3. Contoh: 1,3,5.' },
  hak_subjek_batas_hari: { label: 'Batas jawaban hak subjek data (hari)', tipe: 'angka', izin: 'kelola_pdp', cek: bulat(1, 90), ket: 'Tenggat bawaan permintaan subjek data. Sesuaikan dengan ketentuan yang berlaku.' },
  retensi_kontrak_tahun: { label: 'Retensi kontrak (tahun setelah berakhir)', tipe: 'angka', izin: 'kelola_pdp', cek: bulat(1, 50), ket: 'Dasar laporan retensi. Sistem tidak menghapus otomatis dan legal hold menahan.' },
};

export function pasangKebijakan(api, { db, catat, izin }) {
  const baca = async () => {
    const rows = await db.q('SELECT kunci, nilai FROM pengaturan WHERE kunci = ANY($1)', [Object.keys(KEBIJAKAN)]);
    const peta = Object.fromEntries(rows.map((r) => [r.kunci, r.nilai]));
    return Object.entries(KEBIJAKAN).map(([kunci, k]) => ({ kunci, label: k.label, tipe: k.tipe, ket: k.ket, izin: k.izin, nilai: peta[kunci] ?? '' }));
  };
  api.get('/kebijakan', izin('lihat_kewenangan'), async (req, res, next) => {
    try { res.json((await baca()).map((k) => ({ ...k, bisa_ubah: boleh(req.pengguna.peran, k.izin) }))); } catch (e) { next(e); }
  });
  api.patch('/kebijakan', izin('lihat_kewenangan'), async (req, res, next) => {
    try {
      const b = req.body ?? {}; const kunci = Object.keys(b);
      if (!kunci.length) tolak('Tidak ada yang diubah.');
      if (kunci.some((k) => !KEBIJAKAN[k])) tolak('Kebijakan tidak dikenal.');
      if (kunci.some((k) => !boleh(req.pengguna.peran, KEBIJAKAN[k].izin))) tolak('Anda tidak berwenang mengubah kebijakan ini.', 403, 'dilarang');
      stepUp(req);
      const baru = Object.fromEntries(kunci.map((k) => [k, KEBIJAKAN[k].cek(b[k])]));
      const lama = Object.fromEntries((await baca()).map((k) => [k.kunci, k.nilai]));
      await db.tx(async (t) => {
        for (const k of kunci) {
          if (baru[k] === lama[k]) continue;
          await t.jalankan('INSERT INTO pengaturan (kunci, nilai) VALUES ($1,$2) ON CONFLICT (kunci) DO UPDATE SET nilai = $2', [k, baru[k]]);
          await catat(req, 'kebijakan_diubah', 'pengaturan', null, `${k}: ${lama[k]} -> ${baru[k]}`, t);
        }
      });
      res.json(await baca());
    } catch (e) { next(e); }
  });
}
