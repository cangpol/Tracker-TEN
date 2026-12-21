// Klausul standar + deviasi per kontrak, klasifikasi/legal hold, dan modul UU PDP (RoPA, hak subjek data, insiden, laporan retensi).
import { tolak, tanggalSah } from './umum.js';
import { boleh } from './akses.js';
import { hariIni, tambahHari } from './logika.js';

const KLASIFIKASI = ['publik', 'internal', 'rahasia', 'sangat_rahasia'];
const JENIS_HAK = ['akses', 'koreksi', 'hapus', 'tarik_persetujuan', 'keberatan', 'portabilitas'];
const teks = (b, f, { wajib = false, maks = 500 } = {}) => {
  const v = b[f] == null ? '' : String(b[f]).trim();
  if (wajib && !v) tolak(`Kolom ${f} wajib diisi.`);
  if (v.length > maks) tolak(`Kolom ${f} terlalu panjang (maks ${maks}).`);
  return v || null;
};
const setelan = async (q, kunci) => (await q.satu('SELECT nilai FROM pengaturan WHERE kunci = $1', [kunci]))?.nilai;
const id = (v) => Number(v) || 0;

/** Klausul + penilaian satu kontrak. Klausul wajib yang belum dinilai dihitung "tidak_ada". */
export async function klausulKontrak(q, kontrakId) {
  return q.q(`SELECT c.id AS klausul_id, c.kode, c.judul, c.wajib, c.bobot, COALESCE(n.status, 'belum') AS status, n.alasan
    FROM klausul c LEFT JOIN kontrak_klausul n ON n.klausul_id = c.id AND n.kontrak_id = $1 WHERE c.aktif ORDER BY c.kode`, [kontrakId]);
}
/** Untuk skor: klausul menyimpang, atau wajib yang belum dinilai/tidak ada. */
export const deviasiSkor = (rows) => rows.filter((r) => r.status === 'deviasi' || r.status === 'tidak_ada' || (r.wajib && r.status === 'belum'))
  .map((r) => ({ ...r, status: r.status === 'belum' ? 'tidak_ada' : r.status }));

export function pasangKepatuhan(api, { db, catat, izin, ambilKontrak }) {
  // ---- Klausul
  api.get('/klausul', izin('lihat_kewenangan'), async (_req, res, next) => { try { res.json(await db.q('SELECT * FROM klausul ORDER BY kode')); } catch (e) { next(e); } });
  api.post('/klausul', izin('kelola_klausul'), async (req, res, next) => {
    try {
      const b = req.body ?? {}; const bobot = Number(b.bobot ?? 5);
      if (!Number.isInteger(bobot) || bobot < 1 || bobot > 10) tolak('Bobot 1–10.');
      const r = await db.satu('INSERT INTO klausul (kode, judul, teks_standar, wajib, bobot) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (kode) DO NOTHING RETURNING *',
        [teks(b, 'kode', { wajib: true, maks: 30 }).toUpperCase(), teks(b, 'judul', { wajib: true, maks: 150 }), teks(b, 'teks_standar', { wajib: true, maks: 5000 }), !!b.wajib, bobot]);
      if (!r) tolak('Kode klausul sudah dipakai.', 409, 'duplikat');
      await catat(req, 'klausul_dibuat', 'klausul', r.id, r.kode);
      res.status(201).json(r);
    } catch (e) { next(e); }
  });
  api.patch('/klausul/:id', izin('kelola_klausul'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      const lama = await db.satu('SELECT * FROM klausul WHERE id = $1', [id(req.params.id)]);
      if (!lama) tolak('Klausul tidak ditemukan.', 404, 'tidak_ditemukan');
      const bobot = b.bobot === undefined ? lama.bobot : Number(b.bobot);
      if (!Number.isInteger(bobot) || bobot < 1 || bobot > 10) tolak('Bobot 1–10.');
      const r = await db.satu('UPDATE klausul SET judul=$1, teks_standar=$2, wajib=$3, bobot=$4, aktif=$5 WHERE id=$6 RETURNING *',
        [b.judul === undefined ? lama.judul : teks(b, 'judul', { wajib: true, maks: 150 }), b.teks_standar === undefined ? lama.teks_standar : teks(b, 'teks_standar', { wajib: true, maks: 5000 }),
          b.wajib === undefined ? lama.wajib : !!b.wajib, bobot, b.aktif === undefined ? lama.aktif : !!b.aktif, lama.id]);
      await catat(req, 'klausul_diubah', 'klausul', r.id, r.kode);
      res.json(r);
    } catch (e) { next(e); }
  });
  api.put('/kontrak/:id/klausul/:klausulId', izin('kelola_klausul'), async (req, res, next) => {
    try {
      const k = await ambilKontrak(req.params.id, req.pengguna);
      const b = req.body ?? {};
      if (!['standar', 'deviasi', 'tidak_ada'].includes(b.status)) tolak('Status klausul tidak valid.');
      const alasan = teks(b, 'alasan', { maks: 1000 });
      if (b.status !== 'standar' && !alasan) tolak('Deviasi atau klausul yang tidak ada wajib disertai alasan.');
      const c = await db.satu('SELECT id, kode FROM klausul WHERE id = $1 AND aktif', [id(req.params.klausulId)]);
      if (!c) tolak('Klausul tidak ditemukan.', 404, 'tidak_ditemukan');
      await db.jalankan(`INSERT INTO kontrak_klausul (kontrak_id, klausul_id, status, alasan, dicatat_oleh) VALUES ($1,$2,$3,$4,$5)
        ON CONFLICT (kontrak_id, klausul_id) DO UPDATE SET status=$3, alasan=$4, dicatat_oleh=$5, waktu=now()`, [k.id, c.id, b.status, b.status === 'standar' ? null : alasan, req.pengguna.id]);
      await catat(req, 'klausul_dinilai', 'kontrak', k.id, `${c.kode}: ${b.status}`);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  // ---- Klasifikasi, data pribadi, legal hold
  api.put('/kontrak/:id/kepatuhan', izin('kelola_pdp'), async (req, res, next) => {
    try {
      const k = await ambilKontrak(req.params.id, req.pengguna);
      const b = req.body ?? {};
      const klas = b.klasifikasi ?? k.klasifikasi;
      if (!KLASIFIKASI.includes(klas)) tolak('Klasifikasi tidak valid.');
      const hold = b.legal_hold === undefined ? k.legal_hold : !!b.legal_hold;
      const alasan = hold ? teks(b.legal_hold === undefined ? { a: k.legal_hold_alasan } : b, b.legal_hold === undefined ? 'a' : 'legal_hold_alasan', { wajib: true }) : null;
      await db.tx(async (t) => {
        await t.jalankan('UPDATE kontrak SET klasifikasi=$1, mengandung_data_pribadi=$2, legal_hold=$3, legal_hold_alasan=$4 WHERE id=$5',
          [klas, b.mengandung_data_pribadi === undefined ? k.mengandung_data_pribadi : !!b.mengandung_data_pribadi, hold, alasan, k.id]);
        if (hold !== k.legal_hold) await catat(req, 'legal_hold_diubah', 'kontrak', k.id, hold ? 'dipasang' : 'dilepas', t);
        if (klas !== k.klasifikasi) await catat(req, 'klasifikasi_diubah', 'kontrak', k.id, `${k.klasifikasi}->${klas}`, t);
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  // ---- UU PDP
  api.get('/pdp', izin('lihat_pdp'), async (req, res, next) => {
    try {
      // Nama pemohon dan catatan adalah data pribadi: hanya pengelola PDP (Legal) yang melihatnya; peran baca saja melihat statusnya.
      const penuh = boleh(req.pengguna.peran, 'kelola_pdp');
      const permintaan = (await db.q('SELECT * FROM permintaan_subjek_data ORDER BY id DESC LIMIT 200')).map((p) => (penuh ? p : { ...p, pemohon: '(disembunyikan)', catatan: null }));
      res.json({
        ropa: await db.q('SELECT * FROM ropa ORDER BY id DESC'),
        permintaan,
        insiden: await db.q('SELECT * FROM insiden_data ORDER BY id DESC LIMIT 100'),
        retensi_tahun: Number(await setelan(db, 'retensi_kontrak_tahun')),
      });
    } catch (e) { next(e); }
  });
  api.post('/pdp/ropa', izin('kelola_pdp'), async (req, res, next) => {
    try {
      const b = req.body ?? {}; const th = Number(b.retensi_tahun);
      if (!Number.isInteger(th) || th < 1 || th > 50) tolak('Retensi 1–50 tahun.');
      const r = await db.satu('INSERT INTO ropa (kegiatan, tujuan, dasar_pemrosesan, kategori_data, kategori_subjek, penerima, retensi_tahun, pemilik) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
        [teks(b, 'kegiatan', { wajib: true, maks: 200 }), teks(b, 'tujuan', { wajib: true }), teks(b, 'dasar_pemrosesan', { wajib: true, maks: 200 }), teks(b, 'kategori_data', { wajib: true }),
          teks(b, 'kategori_subjek', { wajib: true }), teks(b, 'penerima'), th, teks(b, 'pemilik', { wajib: true, maks: 150 })]);
      await catat(req, 'ropa_dicatat', 'ropa', r.id, 'baru');
      res.status(201).json(r);
    } catch (e) { next(e); }
  });
  api.post('/pdp/permintaan', izin('kelola_pdp'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      if (!JENIS_HAK.includes(b.jenis)) tolak('Jenis permintaan tidak valid.');
      const diterima = b.diterima ?? hariIni();
      if (!tanggalSah(diterima)) tolak('Tanggal diterima tidak valid.');
      const hari = Number(await setelan(db, 'hak_subjek_batas_hari')) || 14;
      const r = await db.satu('INSERT INTO permintaan_subjek_data (jenis, pemohon, kontrak_id, diterima, batas, catatan, dicatat_oleh) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, batas',
        [b.jenis, teks(b, 'pemohon', { wajib: true, maks: 150 }), b.kontrak_id ? id(b.kontrak_id) : null, diterima, tambahHari(diterima, hari), teks(b, 'catatan'), req.pengguna.id]);
      await catat(req, 'hak_subjek_dicatat', 'permintaan_subjek_data', r.id, b.jenis);
      res.status(201).json(r);
    } catch (e) { next(e); }
  });
  api.patch('/pdp/permintaan/:id', izin('kelola_pdp'), async (req, res, next) => {
    try {
      const st = req.body?.status;
      if (!['diproses', 'selesai', 'ditolak'].includes(st)) tolak('Status tidak valid.');
      if (st === 'ditolak' && !teks(req.body, 'catatan')) tolak('Penolakan wajib disertai catatan.');
      const r = await db.satu('UPDATE permintaan_subjek_data SET status=$1, catatan=COALESCE($2, catatan), selesai_pada = CASE WHEN $1 = \'diproses\' THEN NULL ELSE now() END WHERE id=$3 RETURNING id',
        [st, teks(req.body, 'catatan'), id(req.params.id)]);
      if (!r) tolak('Permintaan tidak ditemukan.', 404, 'tidak_ditemukan');
      await catat(req, 'hak_subjek_dicatat', 'permintaan_subjek_data', r.id, st);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  api.post('/pdp/insiden', izin('kelola_pdp'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      const diketahui = b.diketahui ? new Date(b.diketahui) : new Date();
      if (Number.isNaN(diketahui.getTime()) || diketahui > new Date(Date.now() + 60_000)) tolak('Waktu diketahui tidak valid.');
      const batas = new Date(diketahui.getTime() + 72 * 3600_000); // UU PDP: pemberitahuan paling lambat 3x24 jam
      const r = await db.satu('INSERT INTO insiden_data (ringkasan, diketahui, batas_pemberitahuan, dicatat_oleh) VALUES ($1,$2,$3,$4) RETURNING id, batas_pemberitahuan',
        [teks(b, 'ringkasan', { wajib: true, maks: 1000 }), diketahui, batas, req.pengguna.id]);
      await catat(req, 'insiden_dicatat', 'insiden_data', r.id, 'baru');
      res.status(201).json(r);
    } catch (e) { next(e); }
  });
  api.patch('/pdp/insiden/:id', izin('kelola_pdp'), async (req, res, next) => {
    try {
      const st = req.body?.status;
      if (!['dilaporkan', 'ditutup'].includes(st)) tolak('Status tidak valid.');
      const r = await db.satu('UPDATE insiden_data SET status=$1, dilaporkan_pada = CASE WHEN $1 = \'dilaporkan\' THEN now() ELSE dilaporkan_pada END WHERE id=$2 RETURNING id', [st, id(req.params.id)]);
      if (!r) tolak('Insiden tidak ditemukan.', 404, 'tidak_ditemukan');
      await catat(req, 'insiden_dicatat', 'insiden_data', r.id, st);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  // Laporan retensi: hanya daftar kontrak lewat masa simpan. Tidak menghapus apa pun; legal hold menahan.
  api.get('/pdp/retensi', izin('lihat_pdp'), async (_req, res, next) => {
    try {
      const th = Number(await setelan(db, 'retensi_kontrak_tahun')) || 10;
      const rows = await db.q(`SELECT id, nomor_registrasi, judul, tanggal_berakhir, legal_hold FROM kontrak
        WHERE tanggal_berakhir IS NOT NULL AND tanggal_berakhir < (current_date - ($1 || ' years')::interval) ORDER BY tanggal_berakhir`, [th]);
      res.json({ retensi_tahun: th, siap_ditinjau: rows.filter((r) => !r.legal_hold), ditahan: rows.filter((r) => r.legal_hold) });
    } catch (e) { next(e); }
  });
}
