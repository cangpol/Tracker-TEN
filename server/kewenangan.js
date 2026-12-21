// Matriks kewenangan (Delegation of Authority). Aturan hanya MENAMBAH syarat persetujuan di atas aturan dasar
// (nilai > 0 -> Finance; risiko tinggi / nilai >= ambang -> Direksi); tidak pernah menguranginya. Diubah oleh Direksi, tanpa hapus.
import { tolak } from './umum.js';
import { stepUp } from './mfa.js';
import { aturanCocok, perluFinance, perluDireksi } from './logika.js';
import { ambang } from './data.js';

const JENIS = ['MoU', 'PKS', 'NDA', 'SPK', 'kontrak_vendor'];
const RISIKO = ['rendah', 'sedang', 'tinggi'];

function bersih(b, lama = {}) {
  const pilih = (f, boleh) => {
    if (b[f] === undefined) return lama[f] ?? null;
    if (b[f] === null || b[f] === '') return null;
    if (!boleh.includes(b[f])) tolak(`Nilai ${f} tidak valid.`);
    return b[f];
  };
  const angka = (f, bawaan) => {
    if (b[f] === undefined) return lama[f] ?? bawaan;
    if (b[f] === null || b[f] === '') return bawaan;
    const n = Number(b[f]);
    if (!Number.isFinite(n) || n < 0 || n > 1e15) tolak(`Kolom ${f} harus angka tidak negatif.`);
    return n;
  };
  const nama = b.nama === undefined ? lama.nama : String(b.nama).trim();
  if (!nama || nama.length > 150) tolak('Nama aturan wajib diisi (maks 150 karakter).');
  const o = {
    nama, jenis_dokumen: pilih('jenis_dokumen', JENIS), risiko: pilih('risiko', RISIKO),
    nilai_min: angka('nilai_min', 0), nilai_maks: angka('nilai_maks', null),
    wajib_finance: b.wajib_finance === undefined ? !!lama.wajib_finance : !!b.wajib_finance,
    wajib_direksi: b.wajib_direksi === undefined ? !!lama.wajib_direksi : !!b.wajib_direksi,
    aktif: b.aktif === undefined ? lama.aktif ?? true : !!b.aktif,
  };
  if (o.nilai_maks !== null && o.nilai_maks <= o.nilai_min) tolak('Nilai maksimum harus lebih besar dari nilai minimum.');
  if (!o.wajib_finance && !o.wajib_direksi) tolak('Aturan harus mewajibkan Finance, Direksi, atau keduanya.');
  return o;
}
const ringkas = (o) => `${o.nama}|${o.jenis_dokumen ?? '*'}|${o.risiko ?? '*'}|${o.nilai_min}-${o.nilai_maks ?? '~'}|F${+!!o.wajib_finance}D${+!!o.wajib_direksi}|${o.aktif ? 'aktif' : 'nonaktif'}`;

export function pasangKewenangan(api, { db, catat, izin }) {
  api.get('/kewenangan', izin('lihat_kewenangan'), async (_req, res, next) => {
    try { res.json(await db.q('SELECT * FROM kewenangan ORDER BY aktif DESC, id')); } catch (e) { next(e); }
  });

  // Simulasi: tahap apa yang akan diwajibkan untuk kombinasi ini (tanpa mengubah data).
  api.get('/kewenangan/simulasi', izin('lihat_kewenangan'), async (req, res, next) => {
    try {
      const k = { nilai_kontrak: Number(req.query.nilai) || 0, jenis_dokumen: String(req.query.jenis ?? ''), tingkat_risiko: String(req.query.risiko ?? 'sedang') };
      const amb = await ambang(db);
      res.json({
        tahap: ['legal', ...(perluFinance(k, amb) ? ['finance'] : []), ...(perluDireksi(k, amb) ? ['direksi'] : [])],
        aturan_cocok: amb.kewenangan.filter((a) => aturanCocok(k, a)).length,
      });
    } catch (e) { next(e); }
  });

  api.post('/kewenangan', izin('kelola_kewenangan'), async (req, res, next) => {
    try {
      stepUp(req);
      const o = bersih(req.body ?? {});
      const r = await db.satu(`INSERT INTO kewenangan (nama, jenis_dokumen, risiko, nilai_min, nilai_maks, wajib_finance, wajib_direksi, aktif, dibuat_oleh)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, [o.nama, o.jenis_dokumen, o.risiko, o.nilai_min, o.nilai_maks, o.wajib_finance, o.wajib_direksi, o.aktif, req.pengguna.id]);
      await catat(req, 'kewenangan_dibuat', 'kewenangan', r.id, ringkas(o));
      res.status(201).json(r);
    } catch (e) { next(e); }
  });

  api.patch('/kewenangan/:id', izin('kelola_kewenangan'), async (req, res, next) => {
    try {
      stepUp(req);
      const lama = await db.satu('SELECT * FROM kewenangan WHERE id = $1', [Number(req.params.id) || 0]);
      if (!lama) tolak('Aturan tidak ditemukan.', 404, 'tidak_ditemukan');
      const o = bersih(req.body ?? {}, lama);
      const r = await db.satu(`UPDATE kewenangan SET nama=$1, jenis_dokumen=$2, risiko=$3, nilai_min=$4, nilai_maks=$5, wajib_finance=$6, wajib_direksi=$7, aktif=$8 WHERE id=$9 RETURNING *`,
        [o.nama, o.jenis_dokumen, o.risiko, o.nilai_min, o.nilai_maks, o.wajib_finance, o.wajib_direksi, o.aktif, lama.id]);
      await catat(req, 'kewenangan_diubah', 'kewenangan', lama.id, `${ringkas(lama)} => ${ringkas(o)}`);
      res.json(r);
    } catch (e) { next(e); }
  });
}
