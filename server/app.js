import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { cocokSandi, hashSandi, HASH_PALSU } from './sandi.js';
import { boleh, izinPeran, terbatasDivisi, LABEL_PERAN, RINGKAS_PERAN, PERAN } from './akses.js';
import { AKUN } from './demo.js';
import { PgStore } from './sesi.js';
import { Galat, tolak } from './umum.js';
import { domainDiizinkan } from './data.js';
import { pasangKontrak, JENIS, RISIKO, JENIS_KONTRAK, KATEGORI } from './kontrak.js';
import { pasangPengguna } from './pengguna.js';
import { pasangNotifikasi } from './notifikasi.js';
import { pasangMaster } from './master.js';
import { pasangKewenangan } from './kewenangan.js';
import { pasangEntitas } from './entitas.js';
import { pasangKebijakan } from './kebijakan.js';
import { segelAudit } from './laporan.js';
import { jalankanJobBerakhir, jalankanReminder, jalankanEskalasiSla, jalankanKedaluwarsa } from './jobs.js';
import { batasLaju, cekAsal } from './batas.js';
import { rahasiaBaru, cocokKode, uriOtp, sandikan, bukaSandi, perluMfa, sidikEmail } from './mfa.js';

const BATAS_LOGIN_GAGAL = 10; // per IP per 15 menit, dihitung dari audit_log agar berlaku lintas instance
const BATAS_GAGAL_AKUN = 5; // per akun per 15 menit (login dan MFA), dari audit_log; akun terkunci sementara walau sandi benar
const MFA_TUNDA_MS = 5 * 60 * 1000;

const regenerasi = (req) => new Promise((ok, gagal) => req.session.regenerate((e) => (e ? gagal(e) : ok())));

export function buatApp(db, { kirimEmail = null } = {}) {
  const app = express();
  const produksi = process.env.NODE_ENV === 'production';
  if (produksi && !process.env.SESSION_SECRET) throw new Error('SESSION_SECRET wajib diisi di produksi.');
  const demoAktif = () => process.env.DEMO_MODE === '1';

  app.disable('x-powered-by');
  if (process.env.VERCEL || process.env.TRUST_PROXY) app.set('trust proxy', 1); // di belakang proxy: IP dan cookie secure benar
  app.use(helmet());
  // Pengurai kecil untuk semua rute; unggah berkas memakai pengurai besar sendiri setelah login (server/berkas.js).
  app.use((req, res, next) => (/\/kontrak\/\d+\/berkas$/.test(req.path) ? next() : express.json({ limit: '100kb' })(req, res, next)));
  app.use('/api', cekAsal);

  // Cron (Vercel Cron atau penjadwal lain): dijaga rahasia, sebelum sesi agar tanpa overhead.
  app.get('/api/cron/:job', async (req, res, next) => {
    try {
      const rahasia = process.env.CRON_SECRET;
      if (!rahasia) return res.status(503).json({ kode: 'cron_nonaktif', pesan: 'CRON_SECRET belum diatur.' });
      const a = Buffer.from(req.get('authorization') || ''); const b = Buffer.from(`Bearer ${rahasia}`);
      if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ kode: 'belum_login', pesan: 'Tidak diizinkan.' });
      const { job } = req.params;
      if (!['berakhir', 'reminder', 'semua'].includes(job)) return res.status(404).json({ kode: 'tidak_ditemukan', pesan: 'Job tidak dikenal.' });
      const hasil = {};
      if (job !== 'reminder') hasil.berakhir = await jalankanJobBerakhir(db);
      if (job !== 'berakhir') {
        hasil.reminder = await jalankanReminder(db, { kirimEmail });
        hasil.persetujuan_kedaluwarsa = await jalankanKedaluwarsa(db);
        hasil.eskalasi_sla = await jalankanEskalasiSla(db);
        hasil.audit_disegel = await segelAudit(db);
      }
      res.json(hasil);
    } catch (e) { next(e); }
  });

  app.use(session({
    name: 'ten.sid',
    secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    store: new PgStore(db),
    cookie: { httpOnly: true, sameSite: 'strict', secure: produksi, maxAge: 8 * 3600 * 1000 },
  }));

  // Pelaku diambil dari sesi; aksi anonim (login gagal) tercatat tanpa pelaku.
  const catat = (req, aksi, tabel = null, id = null, ringkasan = null, q = db) =>
    q.jalankan('INSERT INTO audit_log (pelaku_id, ip, aksi, objek_tabel, objek_id, ringkasan) VALUES ($1,$2,$3,$4,$5,$6)',
      [req.pengguna?.id ?? req.session?.penggunaId ?? null, req.ip, aksi, tabel, id, ringkasan]);

  const gagalAkun = async (sidik) => (await db.satu(
    "SELECT count(*)::int AS n FROM audit_log WHERE aksi IN ('login_gagal','mfa_gagal') AND ringkasan = $1 AND waktu > now() - interval '15 minutes'", [sidik])).n;

  const profil = (p) => ({
    id: p.id, nama: p.nama, email: demoAktif() && p.demo ? undefined : p.email, peran: p.peran, peran_label: p.peran === 'pic' && p.divisi_nama ? `PIC · ${p.divisi_nama}` : LABEL_PERAN[p.peran],
    divisi_id: p.divisi_id, divisi_nama: p.divisi_nama ?? null, wajib_ganti: !!p.wajib_ganti, demo: !!p.demo, izin: izinPeran(p.peran),
    mfa_aktif: !!p.mfa_aktif, wajib_mfa: perluMfa(p) && !p.mfa_aktif,
  });

  const api = express.Router();
  api.use(batasLaju({ maks: Number(process.env.BATAS_LAJU) || 600 }));
  api.use('/dokumen/:id/buka', batasLaju({ maks: 60 }));
  api.use('/laporan/ekspor', batasLaju({ maks: 20 }));
  api.use('/kontrak/:id/berkas', batasLaju({ maks: 20 })); // unggah: pengurai besar + enkripsi + pindai
  api.use('/dokumen/:id/unduh', batasLaju({ maks: 60 }));
  api.use('/dokumen/:id/banding', batasLaju({ maks: 20 }));
  api.use('/kontrak/impor', batasLaju({ maks: 10 }));
  api.use('/audit-log/verifikasi', batasLaju({ maks: 10 }));

  // ---------- Publik: demo dan login ----------
  api.get('/demo/akun', async (_req, res, next) => {
    try {
      if (!demoAktif()) return res.json({ aktif: false, akun: [] });
      const baris = await db.q('SELECT id, nama, email, peran FROM pengguna WHERE demo AND aktif');
      const urut = (e) => { const i = AKUN.findIndex((x) => x[1] === e); return i < 0 ? 999 : i; };
      const info = (e) => AKUN.find((x) => x[1] === e);
      res.json({ aktif: true, akun: baris.sort((x, y) => urut(x.email) - urut(y.email) || x.id - y.id).map((p) => ({
        id: p.id, nama: p.nama, peran: p.peran, peran_label: info(p.email)?.[4] ?? LABEL_PERAN[p.peran], ringkas: info(p.email)?.[5] ?? RINGKAS_PERAN[p.peran],
      })) });
    } catch (e) { next(e); }
  });

  // Login satu klik untuk akun demo. Hanya bila DEMO_MODE=1 dan akunnya bertanda demo; akun demo tidak punya kata sandi yang diketahui.
  api.post('/auth/demo', async (req, res, next) => {
    try {
      if (!demoAktif()) return res.status(404).json({ kode: 'tidak_ditemukan', pesan: 'Endpoint tidak ditemukan.' });
      const p = await db.satu('SELECT p.*, d.nama AS divisi_nama FROM pengguna p LEFT JOIN divisi d ON d.id = p.divisi_id WHERE p.id = $1 AND p.demo AND p.aktif', [Number(req.body?.id) || 0]);
      if (!p) return res.status(404).json({ kode: 'tidak_ditemukan', pesan: 'Akun demo tidak ditemukan.' });
      await regenerasi(req);
      req.session.penggunaId = p.id;
      await db.jalankan('UPDATE pengguna SET terakhir_login = now() WHERE id = $1', [p.id]);
      await catat(req, 'login_demo', 'pengguna', p.id);
      res.json(profil(p));
    } catch (e) { next(e); }
  });

  api.post('/auth/login', async (req, res, next) => {
    try {
      const gagal = (await db.satu("SELECT count(*)::int AS n FROM audit_log WHERE aksi = 'login_gagal' AND ip = $1 AND waktu > now() - interval '15 minutes'", [req.ip])).n;
      if (gagal >= BATAS_LOGIN_GAGAL) return res.status(429).json({ kode: 'terlalu_banyak', pesan: 'Terlalu banyak percobaan. Coba lagi nanti.' });
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const sandi = String(req.body?.sandi ?? '');
      const sidik = sidikEmail(email);
      if (await gagalAkun(sidik) >= BATAS_GAGAL_AKUN) return res.status(429).json({ kode: 'terlalu_banyak', pesan: 'Terlalu banyak percobaan untuk akun ini. Coba lagi dalam 15 menit.' });
      const p = await db.satu('SELECT p.*, d.nama AS divisi_nama FROM pengguna p LEFT JOIN divisi d ON d.id = p.divisi_id WHERE p.email = $1 AND p.aktif', [email]);
      // Hash palsu agar waktu respons sama bila email tidak ada (cegah enumerasi akun).
      const ok = cocokSandi(sandi, p ? p.sandi_hash : HASH_PALSU) && p;
      if (!ok) {
        await catat(req, 'login_gagal', 'pengguna', null, sidik);
        return res.status(401).json({ kode: 'login_gagal', pesan: 'Email atau kata sandi salah.' });
      }
      await regenerasi(req);
      if (p.mfa_aktif) {
        // Sandi benar, tetapi sesi belum dianggap masuk sampai kode MFA benar.
        req.session.mfaTertunda = { id: p.id, sampai: Date.now() + MFA_TUNDA_MS, sidik };
        return res.json({ perlu_mfa: true });
      }
      req.session.penggunaId = p.id;
      await db.jalankan('UPDATE pengguna SET terakhir_login = now() WHERE id = $1', [p.id]);
      await catat(req, 'login', 'pengguna', p.id);
      res.json(profil(p));
    } catch (e) { next(e); }
  });

  // Langkah kedua login untuk akun ber-MFA.
  api.post('/auth/mfa/masuk', async (req, res, next) => {
    try {
      const t = req.session.mfaTertunda;
      if (!t || t.sampai < Date.now()) return res.status(401).json({ kode: 'belum_login', pesan: 'Sesi verifikasi habis. Masuk ulang.' });
      if (await gagalAkun(t.sidik) >= BATAS_GAGAL_AKUN) return res.status(429).json({ kode: 'terlalu_banyak', pesan: 'Terlalu banyak percobaan untuk akun ini. Coba lagi dalam 15 menit.' });
      const p = await db.satu('SELECT p.*, d.nama AS divisi_nama FROM pengguna p LEFT JOIN divisi d ON d.id = p.divisi_id WHERE p.id = $1 AND p.aktif AND p.mfa_aktif', [t.id]);
      const langkah = p && cocokKode(bukaSandi(p.mfa_rahasia), req.body?.kode, p.mfa_langkah);
      if (!langkah) {
        await catat(req, 'mfa_gagal', 'pengguna', t.id, t.sidik);
        return res.status(401).json({ kode: 'mfa_salah', pesan: 'Kode tidak sesuai.' });
      }
      if (!(await db.jalankan('UPDATE pengguna SET mfa_langkah = $1, terakhir_login = now() WHERE id = $2 AND mfa_langkah < $1', [langkah, p.id])).rowCount) {
        return res.status(401).json({ kode: 'mfa_salah', pesan: 'Kode sudah dipakai. Tunggu kode berikutnya.' });
      }
      await regenerasi(req);
      req.session.penggunaId = p.id;
      req.session.mfaSegar = Date.now();
      await catat(req, 'login', 'pengguna', p.id, 'mfa');
      res.json(profil(p));
    } catch (e) { next(e); }
  });

  api.post('/auth/logout', async (req, res, next) => {
    try {
      if (req.session.penggunaId) await catat(req, 'logout');
      req.session.destroy(() => res.clearCookie('ten.sid').json({ ok: true }));
    } catch (e) { next(e); }
  });

  // ---------- Wajib login ----------
  // Pengguna dimuat dari database tiap permintaan: akun yang dinonaktifkan atau diubah perannya langsung berlaku.
  api.use(async (req, res, next) => {
    try {
      const p = req.session.penggunaId && await db.satu('SELECT p.*, d.nama AS divisi_nama FROM pengguna p LEFT JOIN divisi d ON d.id = p.divisi_id WHERE p.id = $1', [req.session.penggunaId]);
      if (!p || !p.aktif) {
        const galat = { kode: 'belum_login', pesan: 'Silakan login terlebih dahulu.' };
        return req.session.penggunaId ? req.session.destroy(() => res.status(401).json(galat)) : res.status(401).json(galat);
      }
      req.pengguna = p;
      if (p.wajib_ganti && !['/auth/saya', '/auth/ganti-sandi', '/auth/logout'].includes(req.path)) {
        return res.status(403).json({ kode: 'wajib_ganti_sandi', pesan: 'Ganti kata sandi Anda terlebih dahulu.' });
      }
      if (perluMfa(p) && !p.mfa_aktif && !['/auth/saya', '/auth/ganti-sandi', '/auth/logout', '/auth/mfa/siapkan', '/auth/mfa/aktifkan'].includes(req.path)) {
        return res.status(403).json({ kode: 'wajib_mfa', pesan: 'Aktifkan verifikasi dua langkah (MFA) terlebih dahulu.' });
      }
      next();
    } catch (e) { next(e); }
  });

  const izin = (aksi) => async (req, res, next) => {
    if (boleh(req.pengguna.peran, aksi)) return next();
    try { await catat(req, 'akses_ditolak', null, null, aksi); } catch (e) { return next(e); }
    res.status(403).json({ kode: 'dilarang', pesan: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
  };

  api.get('/auth/saya', (req, res) => res.json(profil(req.pengguna)));

  api.post('/auth/ganti-sandi', async (req, res, next) => {
    try {
      if (req.pengguna.demo) tolak('Akun demo tidak dapat mengganti kata sandi.', 403, 'dilarang');
      const lama = String(req.body?.lama ?? ''); const baru = String(req.body?.baru ?? '');
      if (!cocokSandi(lama, req.pengguna.sandi_hash)) { await catat(req, 'sandi_gagal_ganti', 'pengguna', req.pengguna.id); tolak('Kata sandi lama salah.'); }
      if (baru.length < 12 || baru.length > 200) tolak('Kata sandi baru minimal 12 karakter.');
      if (baru === lama) tolak('Kata sandi baru harus berbeda dari yang lama.');
      await db.jalankan('UPDATE pengguna SET sandi_hash = $1, wajib_ganti = false WHERE id = $2', [hashSandi(baru), req.pengguna.id]);
      await catat(req, 'sandi_diganti', 'pengguna', req.pengguna.id);
      res.json(profil({ ...req.pengguna, wajib_ganti: false }));
    } catch (e) { next(e); }
  });

  // ---------- MFA ----------
  api.post('/auth/mfa/siapkan', async (req, res, next) => {
    try {
      const p = req.pengguna;
      if (p.demo) tolak('Akun demo tidak memakai MFA.', 403, 'dilarang');
      if (p.mfa_aktif) tolak('MFA sudah aktif. Minta Admin Sistem mereset bila perangkat hilang.', 409, 'duplikat');
      const rahasia = rahasiaBaru();
      await db.jalankan('UPDATE pengguna SET mfa_rahasia = $1 WHERE id = $2', [sandikan(rahasia), p.id]);
      await catat(req, 'mfa_disiapkan', 'pengguna', p.id);
      res.json({ rahasia, uri: uriOtp(rahasia, p.email) });
    } catch (e) { next(e); }
  });

  api.post('/auth/mfa/aktifkan', async (req, res, next) => {
    try {
      const p = req.pengguna;
      if (p.mfa_aktif || !p.mfa_rahasia) tolak('Mulai dari langkah siapkan MFA.', 409, 'konflik');
      if (await gagalAkun(sidikEmail(p.email)) >= BATAS_GAGAL_AKUN) tolak('Terlalu banyak percobaan. Coba lagi dalam 15 menit.', 429, 'terlalu_banyak');
      const langkah = cocokKode(bukaSandi(p.mfa_rahasia), req.body?.kode, 0);
      if (!langkah) { await catat(req, 'mfa_gagal', 'pengguna', p.id, sidikEmail(p.email)); tolak('Kode tidak sesuai.', 401, 'mfa_salah'); }
      await db.jalankan('UPDATE pengguna SET mfa_aktif = true, mfa_langkah = $1 WHERE id = $2', [langkah, p.id]);
      req.session.mfaSegar = Date.now();
      await catat(req, 'mfa_diaktifkan', 'pengguna', p.id);
      res.json(profil({ ...p, mfa_aktif: true }));
    } catch (e) { next(e); }
  });

  // Verifikasi ulang (step-up) sebelum aksi persetujuan.
  api.post('/auth/mfa/verifikasi', async (req, res, next) => {
    try {
      const p = req.pengguna;
      if (!p.mfa_aktif) tolak('MFA belum aktif.', 409, 'konflik');
      if (await gagalAkun(sidikEmail(p.email)) >= BATAS_GAGAL_AKUN) tolak('Terlalu banyak percobaan. Coba lagi dalam 15 menit.', 429, 'terlalu_banyak');
      const langkah = cocokKode(bukaSandi(p.mfa_rahasia), req.body?.kode, p.mfa_langkah);
      if (!langkah) { await catat(req, 'mfa_gagal', 'pengguna', p.id, sidikEmail(p.email)); tolak('Kode tidak sesuai.', 401, 'mfa_salah'); }
      if (!(await db.jalankan('UPDATE pengguna SET mfa_langkah = $1 WHERE id = $2 AND mfa_langkah < $1', [langkah, p.id])).rowCount) tolak('Kode sudah dipakai. Tunggu kode berikutnya.', 401, 'mfa_salah');
      req.session.mfaSegar = Date.now();
      await catat(req, 'mfa_diverifikasi', 'pengguna', p.id);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  api.get('/master', async (req, res, next) => {
    try {
      const lihat = boleh(req.pengguna.peran, 'lihat_kontrak');
      res.json({
        divisi: await db.q('SELECT id, kode, nama FROM divisi WHERE aktif ORDER BY nama'),
        entitas: await db.q('SELECT id, kode, nama FROM entitas WHERE aktif ORDER BY id'),
        // PIC hanya mengetahui pihak lawan dari kontrak unitnya sendiri (kontrak unit lain tidak boleh bocor lewat daftar saran).
        counterparty: !lihat ? [] : (await (terbatasDivisi(req.pengguna.peran)
          ? db.q('SELECT DISTINCT c.nama FROM counterparty c JOIN kontrak k ON k.counterparty_id = c.id WHERE k.divisi_id = $1 ORDER BY c.nama', [req.pengguna.divisi_id ?? 0])
          : db.q('SELECT nama FROM counterparty ORDER BY nama'))).map((r) => r.nama),
        jenis_dokumen: JENIS, tingkat_risiko: RISIKO, jenis_kontrak: JENIS_KONTRAK, kategori_dokumen: KATEGORI,
        domain_tautan: lihat ? await domainDiizinkan(db) : [],
      });
    } catch (e) { next(e); }
  });

  const ctx = { db, catat, izin, tolak };
  pasangPengguna(api, ctx);
  pasangNotifikasi(api, { db, tolak, jalankan: (fn) => (req, res, next) => Promise.resolve().then(() => fn(req, res)).catch(next) });
  pasangMaster(api, ctx);
  pasangKewenangan(api, ctx);
  pasangEntitas(api, ctx);
  pasangKebijakan(api, ctx);
  pasangKontrak(api, ctx);

  app.use('/api/v1', api);
  app.use('/api', (_req, res) => res.status(404).json({ kode: 'tidak_ditemukan', pesan: 'Endpoint tidak ditemukan.' }));

  // Klien React hasil build, untuk menjalankan tanpa Vercel (npm start). Di Vercel berkas statis dilayani CDN.
  const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*splat}', (_req, res) => res.sendFile(`${dist}/index.html`));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof Galat) return res.status(err.status).json({ kode: err.kode, pesan: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ kode: 'tidak_valid', pesan: 'Format permintaan tidak valid.' });
    console.error('galat:', err.code ?? '', err.message); // tanpa isi body/parameter agar data sensitif tidak bocor ke log
    res.status(500).json({ kode: 'galat', pesan: 'Terjadi kesalahan pada server.' });
  });

  return app;
}
