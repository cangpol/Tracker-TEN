// Fase 3: segel audit berantai, impor CSV, laporan manajemen, tinjauan akses, pelaksanaan pasca-TTE (kewajiban) dan evaluasi mitra.
import { tolak, tanggalSah } from './umum.js';
import { terbatasDivisi } from './akses.js';
import { hariIni } from './logika.js';

// ---------- Segel audit ----------
// Ringkasan satu baris audit; format tetap supaya hitung ulang sama.
const SQL_BARIS = `concat_ws('|', a.id, to_char(a.waktu AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'), coalesce(a.pelaku_id::text,'~'), coalesce(a.ip,'~'),
  a.aksi, coalesce(a.objek_tabel,'~'), coalesce(a.objek_id::text,'~'), coalesce(a.ringkasan,'~'))`;
const SQL_HASH = `SELECT count(*)::int AS jumlah, encode(sha256(convert_to($3::text || coalesce(string_agg(${SQL_BARIS}, E'\\n' ORDER BY a.id), ''), 'UTF8')), 'hex') AS hash
  FROM audit_log a WHERE a.id BETWEEN $1 AND $2`;

/** Segel baris audit baru sejak segel terakhir. Mengembalikan jumlah baris yang disegel. */
export async function segelAudit(db) {
  return db.tx(async (t) => {
    await t.jalankan('SELECT pg_advisory_xact_lock(4242)');
    const akhir = await t.satu('SELECT sampai_id, hash FROM audit_segel ORDER BY id DESC LIMIT 1');
    const dari = (akhir?.sampai_id ?? 0) + 1;
    // Hanya baris yang sudah pasti terkomit dan lebih tua 1 menit: id identitas bisa terkomit tidak berurutan.
    const sampai = (await t.satu("SELECT max(id) AS m FROM audit_log WHERE waktu < now() - interval '1 minute'")).m;
    if (!sampai || sampai < dari) return 0;
    const h = await t.satu(SQL_HASH, [dari, sampai, akhir?.hash ?? '']);
    if (!h.jumlah) return 0;
    await t.jalankan('INSERT INTO audit_segel (dari_id, sampai_id, jumlah, hash_sebelum, hash) VALUES ($1,$2,$3,$4,$5)', [dari, sampai, h.jumlah, akhir?.hash ?? '', h.hash]);
    return h.jumlah;
  });
}

/** Hitung ulang semua segel. Mengembalikan { ok, segel, rusak: [id segel] }. */
export async function verifikasiAudit(db) {
  const segel = await db.q('SELECT * FROM audit_segel ORDER BY id');
  const rusak = []; let prev = ''; let tepi = 0;
  for (const s of segel) {
    const h = await db.satu(SQL_HASH, [s.dari_id, s.sampai_id, prev]);
    if (h.hash !== s.hash || h.jumlah !== s.jumlah || s.hash_sebelum !== prev || s.dari_id !== tepi + 1) rusak.push(s.id);
    prev = s.hash; tepi = s.sampai_id;
  }
  return { ok: !rusak.length, segel: segel.length, rusak, baris_disegel: tepi, hash_terakhir: prev || null };
}

// ---------- CSV ----------
/** Parser CSV (RFC 4180): kutip ganda, koma/titik koma, baris baru di dalam kutipan. */
export function uraiCsv(teks) {
  const t = teks.replace(/^\uFEFF/, '');
  const sep = (t.split('\n', 1)[0].match(/;/g) ?? []).length > (t.split('\n', 1)[0].match(/,/g) ?? []).length ? ';' : ',';
  const baris = []; let r = []; let c = ''; let kutip = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (kutip) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else kutip = false; } else c += ch; }
    else if (ch === '"') kutip = true;
    else if (ch === sep) { r.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; if (r.some((x) => x !== '')) baris.push(r); r = []; }
    else c += ch;
  }
  r.push(c); if (r.some((x) => x !== '')) baris.push(r);
  return baris;
}

const MAKS_BARIS_IMPOR = 500;
const KOLOM_IMPOR = ['judul', 'jenis_dokumen', 'counterparty_nama', 'divisi_kode', 'pic_nama', 'nomor_kontrak', 'tanggal_ttd', 'tanggal_mulai', 'tanggal_berakhir', 'masa_pemberitahuan_hari', 'perpanjangan_otomatis', 'jenis_kontrak', 'tingkat_risiko', 'ruang_lingkup'];

export function pasangLaporan(api, { db, catat, izin, ambilKontrak, bersihkan, cariCounterparty }) {
  // ---- Segel audit
  api.get('/audit-log/verifikasi', izin('lihat_audit'), async (req, res, next) => {
    try { await segelAudit(db); const h = await verifikasiAudit(db); await catat(req, 'audit_disegel', 'audit_segel', null, h.ok ? 'ok' : 'rusak'); res.json(h); } catch (e) { next(e); }
  });
  api.get('/audit-log/segel', izin('lihat_audit'), async (_req, res, next) => {
    try { res.json(await db.q('SELECT id, dari_id, sampai_id, jumlah, hash, waktu FROM audit_segel ORDER BY id DESC LIMIT 200')); } catch (e) { next(e); }
  });

  // ---- Impor CSV. Pratinjau (simpan=false) tidak mengubah data. Impor selalu membuat Draft; nilai kontrak tidak diimpor.
  api.post('/kontrak/impor', izin('impor_kontrak'), async (req, res, next) => {
    try {
      const u = req.pengguna;
      const csv = String(req.body?.csv ?? '');
      if (!csv.trim()) tolak('Isi CSV kosong.');
      if (csv.length > 90_000) tolak('CSV terlalu besar (maks ±90 KB). Pecah menjadi beberapa berkas.', 413, 'terlalu_besar');
      const [kepala, ...isi] = uraiCsv(csv);
      const kolom = kepala.map((h) => h.trim().toLowerCase());
      const tak = kolom.filter((c) => !KOLOM_IMPOR.includes(c));
      if (tak.length) tolak(`Kolom tidak dikenal: ${tak.join(', ')}. Kolom yang diterima: ${KOLOM_IMPOR.join(', ')}.`);
      if (isi.length > MAKS_BARIS_IMPOR) tolak(`Maksimum ${MAKS_BARIS_IMPOR} baris per impor.`);
      const divisi = new Map((await db.q('SELECT id, kode FROM divisi')).map((d) => [d.kode.toUpperCase(), d.id]));
      const hasil = []; const siap = []; const nomorLihat = new Set();
      isi.forEach((sel, i) => {
        const b = {}; kolom.forEach((c, j) => { if ((sel[j] ?? '').trim() !== '') b[c] = sel[j].trim(); });
        try {
          if (b.divisi_kode) { b.divisi_id = divisi.get(b.divisi_kode.toUpperCase()); if (!b.divisi_id) tolak(`Kode divisi ${b.divisi_kode} tidak dikenal.`); delete b.divisi_kode; }
          if (b.perpanjangan_otomatis !== undefined) b.perpanjangan_otomatis = /^(ya|y|1|true)$/i.test(b.perpanjangan_otomatis);
          if (b.masa_pemberitahuan_hari !== undefined) b.masa_pemberitahuan_hari = Number(b.masa_pemberitahuan_hari);
          if (terbatasDivisi(u.peran)) b.divisi_id = u.divisi_id;
          const d = bersihkan(b, true, u);
          if (d.nomor_kontrak) { if (nomorLihat.has(d.nomor_kontrak)) tolak(`Nomor kontrak ${d.nomor_kontrak} dobel di berkas.`); nomorLihat.add(d.nomor_kontrak); }
          siap.push({ baris: i + 2, d }); hasil.push({ baris: i + 2, ok: true });
        } catch (e) { hasil.push({ baris: i + 2, ok: false, galat: e.message }); }
      });
      const simpan = req.body?.simpan === true;
      let dibuat = 0;
      if (simpan) {
        for (const { baris, d } of siap) {
          try {
            await db.tx(async (t) => {
              const { counterparty_nama: nama, ...sisa } = d;
              sisa.counterparty_id = await cariCounterparty(t, nama);
              const kol = Object.keys(sisa);
              const r = await t.satu(`INSERT INTO kontrak (${kol.join(',')}, entitas_id, dibuat_oleh) VALUES (${kol.map((_, i) => `$${i + 1}`).join(',')}, (SELECT id FROM entitas WHERE aktif ORDER BY id LIMIT 1), $${kol.length + 1}) RETURNING id`,
                [...kol.map((c) => sisa[c]), u.id]);
              await t.jalankan("INSERT INTO riwayat_status (kontrak_id, status_lama, status_baru, pelaku_id, catatan) VALUES ($1,NULL,'draft',$2,'impor CSV')", [r.id, u.id]);
            });
            dibuat++;
          } catch (e) { const h = hasil.find((x) => x.baris === baris); h.ok = false; h.galat = /duplicate|unique/i.test(e.message) ? 'Nomor kontrak sudah ada.' : 'Gagal disimpan.'; }
        }
        await catat(req, 'impor_kontrak', 'kontrak', null, `baris=${isi.length}; dibuat=${dibuat}`);
      }
      res.json({ simpan, total: isi.length, valid: hasil.filter((h) => h.ok).length, dibuat, baris: hasil.filter((h) => !h.ok || !simpan) .slice(0, 200) });
    } catch (e) { next(e); }
  });

  // ---- Laporan manajemen
  api.get('/laporan/manajemen', izin('lihat_laporan'), async (req, res, next) => {
    try {
      const corong = await db.q("SELECT status, count(*)::int AS jumlah FROM kontrak WHERE diarsipkan_pada IS NULL GROUP BY status ORDER BY 2 DESC");
      const lama = await db.q(`SELECT status_baru AS tahap, round(avg(extract(epoch FROM (nxt - waktu)) / 86400)::numeric, 1)::float AS rata_hari, count(*)::int AS jumlah FROM (
        SELECT status_baru, waktu, LEAD(waktu) OVER (PARTITION BY kontrak_id ORDER BY id) AS nxt FROM riwayat_status) x
        WHERE status_baru IN ('review_legal','review_finance','persetujuan_direksi') AND nxt IS NOT NULL GROUP BY 1`);
      const entitas = await db.q("SELECT e.kode, count(k.id)::int AS jumlah FROM entitas e LEFT JOIN kontrak k ON k.entitas_id = e.id AND k.diarsipkan_pada IS NULL GROUP BY e.kode ORDER BY 1");
      const mitra = await db.q(`SELECT c.nama, count(DISTINCT k.id)::int AS kontrak, round(avg(ev.skor)::numeric, 1)::float AS skor_rata FROM counterparty c
        JOIN kontrak k ON k.counterparty_id = c.id AND k.diarsipkan_pada IS NULL LEFT JOIN evaluasi_mitra ev ON ev.counterparty_id = c.id GROUP BY c.id ORDER BY 2 DESC, 1 LIMIT 20`);
      const telat = (await db.satu('SELECT count(*)::int AS n FROM kewajiban WHERE selesai_pada IS NULL AND tanggal_target < $1::date', [hariIni()])).n;
      res.json({ corong, lama_tahap: lama, per_entitas: entitas, mitra_teratas: mitra, kewajiban_terlambat: telat });
    } catch (e) { next(e); }
  });

  // Tinjauan akses berkala: siapa punya peran apa, MFA, login terakhir.
  api.get('/laporan/akses', izin('lihat_audit'), async (req, res, next) => {
    try {
      const rows = await db.q('SELECT p.id, p.nama, p.email, p.peran, p.aktif, p.mfa_aktif, p.terakhir_login, d.kode AS divisi FROM pengguna p LEFT JOIN divisi d ON d.id = p.divisi_id ORDER BY p.peran, p.nama');
      const tanda = (r) => [r.aktif && !r.terakhir_login && 'belum pernah login', r.aktif && r.terakhir_login && Date.now() - new Date(r.terakhir_login) > 90 * 864e5 && 'tidak aktif >90 hari',
        r.aktif && ['admin_sistem', 'legal', 'finance', 'direksi'].includes(r.peran) && !r.mfa_aktif && 'peran istimewa tanpa MFA'].filter(Boolean);
      await catat(req, 'laporan_akses', 'pengguna', null, `baris=${rows.length}`);
      res.json(rows.map((r) => ({ ...r, perlu_ditinjau: tanda(r) })));
    } catch (e) { next(e); }
  });

  // ---- Pelaksanaan pasca-TTD
  const PELAKSANAAN = ['aktif', 'negosiasi_perpanjangan'];
  api.post('/kontrak/:id/kewajiban', izin('kelola_pelaksanaan'), async (req, res, next) => {
    try {
      const k = await ambilKontrak(req.params.id, req.pengguna);
      if (!PELAKSANAAN.includes(k.status)) tolak('Kewajiban dicatat saat kontrak Aktif.', 409, 'transisi_tidak_sah');
      const b = req.body ?? {};
      if (!['kewajiban', 'tonggak', 'laporan'].includes(b.jenis)) tolak('Jenis tidak valid.');
      const deskripsi = String(b.deskripsi ?? '').trim();
      if (!deskripsi || deskripsi.length > 1000) tolak('Deskripsi wajib diisi (maks 1000 karakter).');
      if (!tanggalSah(b.tanggal_target)) tolak('Tanggal target harus berformat YYYY-MM-DD.');
      let pj = null;
      if (b.penanggung_jawab_id) {
        pj = Number(b.penanggung_jawab_id);
        if (!(await db.satu('SELECT 1 AS x FROM pengguna WHERE id = $1 AND aktif', [pj]))) tolak('Penanggung jawab tidak ditemukan.');
      }
      const r = await db.satu('INSERT INTO kewajiban (kontrak_id, jenis, deskripsi, penanggung_jawab_id, tanggal_target, dibuat_oleh) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [k.id, b.jenis, deskripsi, pj, b.tanggal_target, req.pengguna.id]);
      await catat(req, 'kewajiban_dicatat', 'kontrak', k.id, b.jenis);
      res.status(201).json(r);
    } catch (e) { next(e); }
  });
  api.post('/kewajiban/:id/selesai', izin('kelola_pelaksanaan'), async (req, res, next) => {
    try {
      const w = await db.satu('SELECT * FROM kewajiban WHERE id = $1', [Number(req.params.id) || 0]);
      if (!w) tolak('Kewajiban tidak ditemukan.', 404, 'tidak_ditemukan');
      await ambilKontrak(w.kontrak_id, req.pengguna); // cakupan divisi
      const r = await db.satu('UPDATE kewajiban SET selesai_pada = now(), selesai_oleh = $1 WHERE id = $2 AND selesai_pada IS NULL RETURNING id', [req.pengguna.id, w.id]);
      if (!r) tolak('Kewajiban sudah selesai.', 409, 'sudah');
      await catat(req, 'kewajiban_selesai', 'kontrak', w.kontrak_id, w.jenis);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  api.post('/kontrak/:id/evaluasi', izin('kelola_pelaksanaan'), async (req, res, next) => {
    try {
      const k = await ambilKontrak(req.params.id, req.pengguna);
      if (!PELAKSANAAN.includes(k.status) && k.status !== 'berakhir') tolak('Evaluasi mitra dicatat untuk kontrak Aktif atau Berakhir.', 409, 'transisi_tidak_sah');
      const b = req.body ?? {}; const skor = Number(b.skor);
      if (!Number.isInteger(skor) || skor < 1 || skor > 5) tolak('Skor 1–5.');
      if (!/^\d{4}(-Q[1-4])?$/.test(String(b.periode ?? ''))) tolak('Periode berformat YYYY atau YYYY-Q1..Q4.');
      const catatan = String(b.catatan ?? '').trim().slice(0, 2000) || null;
      const r = await db.satu('INSERT INTO evaluasi_mitra (kontrak_id, counterparty_id, periode, skor, catatan, dinilai_oleh) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [k.id, k.counterparty_id, b.periode, skor, catatan, req.pengguna.id]);
      await catat(req, 'evaluasi_dicatat', 'kontrak', k.id, `${b.periode}: ${skor}`);
      res.status(201).json(r);
    } catch (e) { next(e); }
  });
}
