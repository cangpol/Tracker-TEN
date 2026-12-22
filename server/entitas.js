// Multi-entitas, nomor registrasi tunggal, profil counterparty, dan due diligence (KYC, sanksi, PEP, anti-suap, konflik kepentingan).
import { tolak, tanggalSah } from './umum.js';
import { hariIni, selisihHari } from './logika.js';
import { stepUp } from './mfa.js';

const KODE_JENIS = { MoU: 'MOU', PKS: 'PKS', NDA: 'NDA', SPK: 'SPK', kontrak_vendor: 'KVD' };
const JENIS_CP = ['sekolah', 'institusi', 'vendor', 'klien', 'pemerintah'];
export const JENIS_DD = ['kyc', 'sanksi', 'pep', 'antisuap', 'konflik_kepentingan'];
const HASIL_DD = ['lolos', 'perlu_tinjauan', 'gagal'];

/** Entitas aktif bawaan (yang pertama dibuat) atau yang dipilih; harus aktif. `q` = db atau transaksi. */
export async function resolusiEntitas(q, id) {
  const e = id === undefined || id === null || id === ''
    ? await q.satu('SELECT id, kode FROM entitas WHERE aktif ORDER BY id LIMIT 1')
    : await q.satu('SELECT id, kode FROM entitas WHERE id = $1 AND aktif', [Number(id) || 0]);
  if (!e) tolak('Entitas tidak ditemukan atau tidak aktif.');
  return e;
}

/**
 * Nomor registrasi: ENTITAS/JENIS/TAHUN/URUT. Penghitung per entitas per tahun dikunci baris (UPSERT) di dalam transaksi pemanggil,
 * jadi dua permintaan bersamaan tidak pernah mendapat nomor sama. Nomor tidak dipakai ulang bila transaksi dibatalkan.
 */
export async function beriNomorRegistrasi(t, k) {
  const e = await resolusiEntitas(t, k.entitas_id);
  const tahun = Number(hariIni().slice(0, 4));
  const { terakhir } = await t.satu(`INSERT INTO penghitung_registrasi (entitas_id, tahun, terakhir) VALUES ($1,$2,1)
    ON CONFLICT (entitas_id, tahun) DO UPDATE SET terakhir = penghitung_registrasi.terakhir + 1 RETURNING terakhir`, [e.id, tahun]);
  const nomor = `${e.kode}/${KODE_JENIS[k.jenis_dokumen] ?? 'DOK'}/${tahun}/${String(terakhir).padStart(4, '0')}`;
  await t.jalankan('UPDATE kontrak SET nomor_registrasi = $1, entitas_id = $2 WHERE id = $3', [nomor, e.id, k.id]);
  return nomor;
}

const setelan = async (q, kunci) => (await q.satu('SELECT nilai FROM pengaturan WHERE kunci = $1', [kunci]))?.nilai ?? '';

/** Status due diligence satu counterparty: catatan terbaru tiap jenis, apakah masih berlaku, dan apakah lengkap untuk jenis yang diwajibkan. */
export async function statusDueDiligence(q, counterpartyId, hari = hariIni()) {
  const wajib = (await setelan(q, 'due_diligence_jenis_wajib')).split(',').map((x) => x.trim()).filter((x) => JENIS_DD.includes(x));
  const baris = await q.q('SELECT DISTINCT ON (jenis) id, jenis, hasil, tanggal, berlaku_sampai, catatan FROM due_diligence WHERE counterparty_id = $1 ORDER BY jenis, id DESC', [counterpartyId]);
  const peta = new Map(baris.map((b) => [b.jenis, b]));
  const butir = JENIS_DD.map((jenis) => {
    const b = peta.get(jenis);
    const status = !b ? 'belum' : b.hasil !== 'lolos' ? b.hasil : selisihHari(b.berlaku_sampai, hari) < 0 ? 'kedaluwarsa' : 'lolos';
    return { jenis, wajib: wajib.includes(jenis), status, tanggal: b?.tanggal ?? null, berlaku_sampai: b?.berlaku_sampai ?? null, catatan: b?.catatan ?? null };
  });
  const kurang = butir.filter((b) => b.wajib && b.status !== 'lolos');
  const gagal = butir.filter((b) => b.status === 'gagal');
  return { butir, lengkap: !kurang.length && !gagal.length, kurang: [...new Set([...kurang, ...gagal].map((b) => `${b.jenis} (${b.status})`))] };
}

/** Pesan galat bila due diligence menghalangi kontrak maju dari Review Legal, atau null. */
export async function cekDueDiligence(q, k) {
  if ((await setelan(q, 'wajib_due_diligence')) !== '1') return null;
  const s = await statusDueDiligence(q, k.counterparty_id);
  return s.lengkap ? null : `Due diligence counterparty belum memenuhi syarat: ${s.kurang.join(', ')}. Catat hasilnya di profil counterparty.`;
}

const bersihTeks = (b, f, maks) => {
  if (b[f] === undefined) return undefined;
  const v = b[f] === null ? '' : String(b[f]).trim();
  if (v.length > maks) tolak(`Kolom ${f} terlalu panjang (maks ${maks}).`);
  return v || null;
};

export function pasangEntitas(api, { db, catat, izin }) {
  api.get('/entitas', izin('lihat_kontrak'), async (_req, res, next) => {
    try { res.json(await db.q('SELECT id, kode, nama, aktif FROM entitas ORDER BY aktif DESC, id')); } catch (e) { next(e); }
  });

  api.post('/entitas', izin('kelola_master_bisnis'), async (req, res, next) => {
    try {
      const kode = String(req.body?.kode ?? '').trim().toUpperCase();
      const nama = String(req.body?.nama ?? '').trim();
      if (!/^[A-Z0-9]{2,10}$/.test(kode)) tolak('Kode entitas 2–10 karakter huruf besar atau angka.');
      if (!nama || nama.length > 150) tolak('Nama entitas wajib diisi (maks 150 karakter).');
      const r = await db.satu('INSERT INTO entitas (kode, nama) VALUES ($1,$2) ON CONFLICT (kode) DO NOTHING RETURNING id, kode, nama, aktif', [kode, nama]);
      if (!r) tolak('Kode entitas sudah dipakai.', 409, 'duplikat');
      await catat(req, 'entitas_dibuat', 'entitas', r.id, kode);
      res.status(201).json(r);
    } catch (e) { next(e); }
  });

  // Kode tidak berubah (sudah tertanam di nomor registrasi). Entitas yang dinonaktifkan tidak muncul di pilihan baru.
  api.patch('/entitas/:id', izin('kelola_master_bisnis'), async (req, res, next) => {
    try {
      const e = await db.satu('SELECT * FROM entitas WHERE id = $1', [Number(req.params.id) || 0]);
      if (!e) tolak('Entitas tidak ditemukan.', 404, 'tidak_ditemukan');
      const nama = req.body?.nama === undefined ? e.nama : String(req.body.nama).trim();
      if (!nama || nama.length > 150) tolak('Nama entitas wajib diisi (maks 150 karakter).');
      const aktif = req.body?.aktif === undefined ? e.aktif : !!req.body.aktif;
      if (!aktif && e.aktif && !(await db.satu('SELECT 1 FROM entitas WHERE aktif AND id <> $1', [e.id]))) tolak('Minimal satu entitas harus aktif.', 409, 'konflik');
      await db.jalankan('UPDATE entitas SET nama = $1, aktif = $2 WHERE id = $3', [nama, aktif, e.id]);
      await catat(req, 'entitas_diubah', 'entitas', e.id, aktif ? 'aktif' : 'nonaktif');
      res.json({ id: e.id, kode: e.kode, nama, aktif });
    } catch (e) { next(e); }
  });

  // ---------- Kebijakan due diligence: dibaca Legal/Finance/Direksi, diubah Direksi saja (dengan MFA segar) ----------
  const bacaKebijakan = async () => ({
    wajib: (await setelan(db, 'wajib_due_diligence')) === '1',
    jenis_wajib: (await setelan(db, 'due_diligence_jenis_wajib')).split(',').map((x) => x.trim()).filter((x) => JENIS_DD.includes(x)),
    jenis_tersedia: JENIS_DD,
  });
  api.get('/due-diligence/kebijakan', izin('lihat_kewenangan'), async (_req, res, next) => { try { res.json(await bacaKebijakan()); } catch (e) { next(e); } });
  api.patch('/due-diligence/kebijakan', izin('kelola_kebijakan_dd'), async (req, res, next) => {
    try {
      stepUp(req);
      const lama = await bacaKebijakan(); const b = req.body ?? {};
      const wajib = b.wajib === undefined ? lama.wajib : !!b.wajib;
      let jenis = lama.jenis_wajib;
      if (b.jenis_wajib !== undefined) {
        if (!Array.isArray(b.jenis_wajib) || b.jenis_wajib.some((j) => !JENIS_DD.includes(j))) tolak('Jenis pemeriksaan tidak valid.');
        jenis = JENIS_DD.filter((j) => b.jenis_wajib.includes(j));
      }
      if (wajib && !jenis.length) tolak('Pilih minimal satu pemeriksaan wajib, atau matikan kewajiban due diligence.');
      await db.tx(async (t) => {
        await t.jalankan("UPDATE pengaturan SET nilai = $1 WHERE kunci = 'wajib_due_diligence'", [wajib ? '1' : '0']);
        await t.jalankan("UPDATE pengaturan SET nilai = $1 WHERE kunci = 'due_diligence_jenis_wajib'", [jenis.join(',')]);
        await catat(req, 'kebijakan_dd_diubah', 'pengaturan', null, `wajib ${lama.wajib ? 1 : 0}->${wajib ? 1 : 0}; jenis ${lama.jenis_wajib.join(',')} -> ${jenis.join(',')}`, t);
      });
      res.json({ wajib, jenis_wajib: jenis, jenis_tersedia: JENIS_DD });
    } catch (e) { next(e); }
  });

  // ---------- Counterparty: profil dan due diligence (Legal) ----------
  api.get('/counterparty', izin('kelola_counterparty'), async (_req, res, next) => {
    try {
      const daftar = await db.q(`SELECT c.id, c.nama, c.jenis, (SELECT count(*)::int FROM kontrak k WHERE k.counterparty_id = c.id AND k.diarsipkan_pada IS NULL) AS kontrak
        FROM counterparty c ORDER BY c.nama`);
      const hari = hariIni();
      res.json(await Promise.all(daftar.map(async (c) => ({ ...c, due_diligence_lengkap: (await statusDueDiligence(db, c.id, hari)).lengkap }))));
    } catch (e) { next(e); }
  });

  const ambilCp = async (id) => {
    const c = await db.satu('SELECT * FROM counterparty WHERE id = $1', [Number(id) || 0]);
    if (!c) tolak('Counterparty tidak ditemukan.', 404, 'tidak_ditemukan');
    return c;
  };

  api.get('/counterparty/:id', izin('kelola_counterparty'), async (req, res, next) => {
    try {
      const c = await ambilCp(req.params.id);
      delete c.nama_normal;
      res.json({
        ...c, due_diligence: await statusDueDiligence(db, c.id),
        riwayat: await db.q(`SELECT d.id, d.jenis, d.hasil, d.tanggal, d.berlaku_sampai, d.catatan, d.waktu, p.nama AS dicatat_nama FROM due_diligence d
          JOIN pengguna p ON p.id = d.dicatat_oleh WHERE d.counterparty_id = $1 ORDER BY d.id DESC LIMIT 50`, [c.id]),
      });
    } catch (e) { next(e); }
  });

  api.patch('/counterparty/:id', izin('kelola_counterparty'), async (req, res, next) => {
    try {
      const c = await ambilCp(req.params.id);
      const b = req.body ?? {};
      if (b.jenis !== undefined && b.jenis !== null && b.jenis !== '' && !JENIS_CP.includes(b.jenis)) tolak('Jenis counterparty tidak valid.');
      const npwp = bersihTeks(b, 'npwp', 30);
      if (npwp && !/^[0-9.\-\s]{15,25}$/.test(npwp)) tolak('NPWP harus 15–20 digit (boleh dengan titik/strip).');
      const email = bersihTeks(b, 'kontak_email', 200);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) tolak('Email kontak tidak valid.');
      const baru = {
        jenis: b.jenis === undefined ? c.jenis : (b.jenis || null), npwp: npwp === undefined ? c.npwp : npwp, alamat: bersihTeks(b, 'alamat', 500) ?? (b.alamat === undefined ? c.alamat : null),
        kontak_nama: bersihTeks(b, 'kontak_nama', 150) ?? (b.kontak_nama === undefined ? c.kontak_nama : null), kontak_email: email === undefined ? c.kontak_email : email,
        kontak_telepon: bersihTeks(b, 'kontak_telepon', 40) ?? (b.kontak_telepon === undefined ? c.kontak_telepon : null),
      };
      await db.jalankan('UPDATE counterparty SET jenis=$1, npwp=$2, alamat=$3, kontak_nama=$4, kontak_email=$5, kontak_telepon=$6 WHERE id=$7',
        [baru.jenis, baru.npwp, baru.alamat, baru.kontak_nama, baru.kontak_email, baru.kontak_telepon, c.id]);
      // Hanya nama kolom (data pribadi dan NPWP tidak masuk log).
      await catat(req, 'counterparty_diubah', 'counterparty', c.id, `kolom: ${Object.keys(b).filter((k) => k in baru).join(',')}`);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  api.post('/counterparty/:id/due-diligence', izin('catat_due_diligence'), async (req, res, next) => {
    try {
      const c = await ambilCp(req.params.id);
      const b = req.body ?? {};
      if (!JENIS_DD.includes(b.jenis)) tolak('Jenis pemeriksaan tidak valid.');
      if (!HASIL_DD.includes(b.hasil)) tolak('Hasil harus lolos, perlu_tinjauan, atau gagal.');
      if (!tanggalSah(b.tanggal) || !tanggalSah(b.berlaku_sampai)) tolak('Tanggal pemeriksaan dan masa berlaku harus berformat YYYY-MM-DD.');
      if (selisihHari(b.berlaku_sampai, b.tanggal) <= 0) tolak('Masa berlaku harus setelah tanggal pemeriksaan.');
      if (selisihHari(b.tanggal, hariIni()) > 0) tolak('Tanggal pemeriksaan tidak boleh di masa depan.');
      const catatan = bersihTeks(b, 'catatan', 2000);
      if (b.hasil !== 'lolos' && !catatan) tolak('Catatan wajib bila hasil bukan lolos.');
      const bukti = bersihTeks(b, 'bukti_lokasi', 500);
      const r = await db.satu(`INSERT INTO due_diligence (counterparty_id, jenis, hasil, tanggal, berlaku_sampai, catatan, bukti_lokasi, dicatat_oleh)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [c.id, b.jenis, b.hasil, b.tanggal, b.berlaku_sampai, catatan, bukti, req.pengguna.id]);
      await catat(req, 'due_diligence_dicatat', 'counterparty', c.id, `${b.jenis}:${b.hasil}`);
      res.status(201).json({ id: r.id, due_diligence: await statusDueDiligence(db, c.id) });
    } catch (e) { next(e); }
  });
}
