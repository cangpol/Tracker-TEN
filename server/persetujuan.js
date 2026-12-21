// Tata kelola persetujuan kontrak: penugasan penyetuju, delegasi bertanggal, pernyataan konflik kepentingan,
// dan pembatalan persetujuan bila naskah/pokok kontrak berubah setelah disetujui.
import { tolak, tanggalSah } from './umum.js';
import { hariIni, selisihHari } from './logika.js';
import { penerimaPeran, buatNotifikasi } from './notifikasi.js';
import { stepUp } from './mfa.js';

export const TAHAP = { review_legal: 'legal', review_finance: 'finance', persetujuan_direksi: 'direksi' };
const PERAN_TAHAP = ['legal', 'finance', 'direksi'];
/** Status yang sudah melewati sedikitnya satu persetujuan: perubahan naskah/pokok membatalkannya. */
export const STATUS_SUDAH_DISETUJUI = ['review_finance', 'persetujuan_direksi', 'menunggu_ttd'];
const MAKS_HARI_DELEGASI = 30;

/** Penugasan aktif satu tahap. Null = tidak ada penugasan: siapa pun pemegang peran boleh. Selain itu daftar id: yang ditugaskan + penerima delegasi hari ini. */
export async function penyetujuBerhak(q, kontrakId, tahap, hari = hariIni()) {
  const tugas = (await q.q('SELECT pengguna_id FROM penugasan WHERE kontrak_id = $1 AND tahap = $2 AND dicabut_pada IS NULL', [kontrakId, tahap])).map((r) => r.pengguna_id);
  if (!tugas.length) return null;
  const wakil = (await q.q('SELECT kepada_id FROM delegasi WHERE dari_id = ANY($1) AND dicabut_pada IS NULL AND $2 BETWEEN mulai AND sampai', [tugas, hari])).map((r) => r.kepada_id);
  return [...new Set([...tugas, ...wakil])];
}

/** Boleh bertindak di tahap berjalan? (belum tentu berwenang menurut peran; ini hanya penugasan dan konflik). */
export async function bolehBertindak(q, user, k) {
  const tahap = TAHAP[k.status];
  if (!tahap || tahap !== user.peran) return true;
  if (await q.satu('SELECT 1 FROM pernyataan_konflik WHERE kontrak_id = $1 AND pengguna_id = $2', [k.id, user.id])) return false;
  const berhak = await penyetujuBerhak(q, k.id, tahap);
  return !berhak || berhak.includes(user.id);
}

/** Penerima notifikasi untuk tahap: yang ditugaskan (dan wakilnya) bila ada, kalau tidak semua pemegang peran. */
export async function penerimaTahap(q, k, tahap) {
  const berhak = await penyetujuBerhak(q, k.id, tahap);
  return berhak ?? (await penerimaPeran(q, tahap, k.divisi_id)).map((x) => x.id);
}

/**
 * Batalkan persetujuan yang sudah ada: kontrak kembali ke Review Legal. Dipanggil di dalam transaksi `t`.
 * Persetujuan lama tetap tersimpan (hanya tambah); riwayat dan audit mencatat alasannya.
 */
export async function batalkanPersetujuan(t, catat, req, k, alasan) {
  const r = await t.jalankan("UPDATE kontrak SET status = 'review_legal', diubah_pada = now() WHERE id = $1 AND status = $2", [k.id, k.status]);
  if (!r.rowCount) return false;
  await t.jalankan('INSERT INTO riwayat_status (kontrak_id, status_lama, status_baru, pelaku_id, catatan) VALUES ($1,$2,$3,$4,$5)',
    [k.id, k.status, 'review_legal', req?.pengguna?.id ?? null, `Persetujuan dibatalkan: ${alasan}`]);
  if (req) await catat(req, 'persetujuan_dibatalkan', 'kontrak', k.id, `${k.status}->review_legal: ${alasan}`, t);
  const tujuan = new Set([...(await penerimaTahap(t, k, 'legal')), ...(await penerimaPeran(t, 'pic', k.divisi_id)).map((x) => x.id)]);
  tujuan.delete(req?.pengguna?.id);
  await buatNotifikasi(t, [...tujuan], { kontrakId: k.id, jenis: 'alur_kerja', pesan: `Kontrak ${k.judul} kembali ke Review Legal: ${alasan}.` });
  return true;
}

export function pasangPenugasan(api, { db, catat, izin, ambilKontrak }) {
  const aktifKontrak = (k) => { if (['arsip', 'berakhir', 'diputus', 'dibatalkan', 'ditolak'].includes(k.status)) tolak('Kontrak ini sudah tidak dalam proses persetujuan.', 409, 'konflik'); };

  // Tugaskan penyetuju tahap tertentu (Legal). Orang itu harus berperan sesuai tahap dan bukan pembuat kontrak.
  api.post('/kontrak/:id/penugasan', izin('tugaskan_penyetuju'), async (req, res, next) => {
    try {
      const k = await ambilKontrak(req.params.id, req.pengguna);
      aktifKontrak(k);
      const tahap = String(req.body?.tahap ?? '');
      if (!PERAN_TAHAP.includes(tahap)) tolak('Tahap harus legal, finance, atau direksi.');
      const orang = await db.satu('SELECT id, nama, peran, aktif FROM pengguna WHERE id = $1', [Number(req.body?.pengguna_id) || 0]);
      if (!orang || !orang.aktif || orang.peran !== tahap) tolak(`Penyetuju harus pengguna aktif berperan ${tahap}.`);
      if (k.dibuat_oleh === orang.id) tolak('Pembuat kontrak tidak boleh menjadi penyetuju.', 403, 'dilarang');
      if (await db.satu('SELECT 1 FROM pernyataan_konflik WHERE kontrak_id = $1 AND pengguna_id = $2', [k.id, orang.id])) tolak('Orang ini menyatakan konflik kepentingan pada kontrak ini.', 409, 'konflik');
      await db.tx(async (t) => {
        const r = await t.jalankan(`INSERT INTO penugasan (kontrak_id, tahap, pengguna_id, ditugaskan_oleh) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [k.id, tahap, orang.id, req.pengguna.id]);
        if (!r.rowCount) tolak('Orang ini sudah ditugaskan.', 409, 'duplikat');
        await buatNotifikasi(t, [orang.id], { kontrakId: k.id, jenis: 'alur_kerja', pesan: `Anda ditugaskan sebagai penyetuju tahap ${tahap} untuk kontrak ${k.judul}.` });
        await catat(req, 'penugasan_dibuat', 'kontrak', k.id, `${tahap}:${orang.id}`, t);
      });
      res.status(201).json({ ok: true });
    } catch (e) { next(e); }
  });

  api.delete('/penugasan/:id', izin('tugaskan_penyetuju'), async (req, res, next) => {
    try {
      const p = await db.satu('SELECT * FROM penugasan WHERE id = $1 AND dicabut_pada IS NULL', [Number(req.params.id) || 0]);
      if (!p) tolak('Penugasan tidak ditemukan.', 404, 'tidak_ditemukan');
      await ambilKontrak(p.kontrak_id, req.pengguna); // di luar cakupan = 404
      await db.jalankan('UPDATE penugasan SET dicabut_pada = now(), dicabut_oleh = $1 WHERE id = $2', [req.pengguna.id, p.id]);
      await catat(req, 'penugasan_dicabut', 'kontrak', p.kontrak_id, `${p.tahap}:${p.pengguna_id}`);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  // Delegasi: penyetuju melimpahkan kewenangan penugasannya ke rekan SEPERAN selama rentang tanggal tertentu (cuti).
  api.post('/delegasi', izin('buat_delegasi'), async (req, res, next) => {
    try {
      const u = req.pengguna;
      stepUp(req);
      const { mulai, sampai } = req.body ?? {};
      const alasan = String(req.body?.alasan ?? '').trim().slice(0, 500);
      if (!tanggalSah(mulai) || !tanggalSah(sampai)) tolak('Tanggal mulai dan sampai harus berformat YYYY-MM-DD.');
      if (selisihHari(mulai, hariIni()) < 0) tolak('Tanggal mulai tidak boleh di masa lalu.');
      if (selisihHari(sampai, mulai) < 0) tolak('Tanggal sampai harus sama atau setelah tanggal mulai.');
      if (selisihHari(sampai, mulai) + 1 > MAKS_HARI_DELEGASI) tolak(`Delegasi maksimal ${MAKS_HARI_DELEGASI} hari. Buat lagi bila perlu.`);
      if (!alasan) tolak('Alasan wajib diisi.');
      const wakil = await db.satu('SELECT id, nama, peran, aktif FROM pengguna WHERE id = $1', [Number(req.body?.kepada_id) || 0]);
      if (!wakil || !wakil.aktif || wakil.id === u.id || wakil.peran !== u.peran) tolak('Penerima delegasi harus pengguna aktif lain dengan peran yang sama.');
      const r = await db.tx(async (t) => {
        const d = await t.satu('INSERT INTO delegasi (dari_id, kepada_id, mulai, sampai, alasan) VALUES ($1,$2,$3,$4,$5) RETURNING id', [u.id, wakil.id, mulai, sampai, alasan]);
        await buatNotifikasi(t, [wakil.id], { jenis: 'alur_kerja', pesan: `${u.nama} mendelegasikan penugasan persetujuannya kepada Anda (${mulai} s.d. ${sampai}).` });
        await catat(req, 'delegasi_dibuat', 'pengguna', wakil.id, `${mulai}..${sampai}`, t);
        return d;
      });
      res.status(201).json(r);
    } catch (e) { next(e); }
  });

  api.get('/delegasi', izin('buat_delegasi'), async (req, res, next) => {
    try {
      res.json({
        calon: await db.q('SELECT id, nama FROM pengguna WHERE aktif AND peran = $1 AND id <> $2 ORDER BY nama', [req.pengguna.peran, req.pengguna.id]),
        data: await db.q(`SELECT d.id, d.mulai, d.sampai, d.alasan, d.dicabut_pada, a.nama AS dari_nama, b.nama AS kepada_nama, d.dari_id, d.kepada_id
          FROM delegasi d JOIN pengguna a ON a.id = d.dari_id JOIN pengguna b ON b.id = d.kepada_id
          WHERE d.dari_id = $1 OR d.kepada_id = $1 ORDER BY d.id DESC LIMIT 30`, [req.pengguna.id]),
      });
    } catch (e) { next(e); }
  });

  api.delete('/delegasi/:id', izin('buat_delegasi'), async (req, res, next) => {
    try {
      const r = await db.jalankan('UPDATE delegasi SET dicabut_pada = now() WHERE id = $1 AND dari_id = $2 AND dicabut_pada IS NULL', [Number(req.params.id) || 0, req.pengguna.id]);
      if (!r.rowCount) tolak('Delegasi tidak ditemukan.', 404, 'tidak_ditemukan');
      await catat(req, 'delegasi_dicabut', 'pengguna', req.pengguna.id, String(req.params.id));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  // Penyetuju menyatakan konflik kepentingan: tidak boleh memutuskan kontrak ini, penugasan dicabut, Legal diberi tahu.
  api.post('/kontrak/:id/konflik', izin('lihat_kontrak'), async (req, res, next) => {
    try {
      const u = req.pengguna;
      if (!PERAN_TAHAP.includes(u.peran)) tolak('Hanya Legal, Finance, atau Direksi yang menyatakan konflik kepentingan.', 403, 'dilarang');
      const k = await ambilKontrak(req.params.id, u);
      const catatan = String(req.body?.catatan ?? '').trim().slice(0, 1000);
      if (!catatan) tolak('Jelaskan konflik kepentingan singkat.');
      await db.tx(async (t) => {
        const r = await t.jalankan('INSERT INTO pernyataan_konflik (kontrak_id, pengguna_id, catatan) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [k.id, u.id, catatan]);
        if (!r.rowCount) tolak('Pernyataan Anda sudah tercatat.', 409, 'duplikat');
        await t.jalankan('UPDATE penugasan SET dicabut_pada = now(), dicabut_oleh = $1 WHERE kontrak_id = $2 AND pengguna_id = $1 AND dicabut_pada IS NULL', [u.id, k.id]);
        await buatNotifikasi(t, (await penerimaPeran(t, 'legal', k.divisi_id)).map((x) => x.id).filter((id) => id !== u.id), { kontrakId: k.id, jenis: 'alur_kerja', pesan: `${u.nama} menyatakan konflik kepentingan pada kontrak ${k.judul}. Tugaskan penyetuju lain.` });
        await catat(req, 'konflik_dinyatakan', 'kontrak', k.id, null, t);
      });
      res.status(201).json({ ok: true });
    } catch (e) { next(e); }
  });
}
