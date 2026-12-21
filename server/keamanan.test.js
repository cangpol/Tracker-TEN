// Fase 0 keamanan: asal permintaan (CSRF), batas per akun, batas laju, MFA TOTP + step-up. PostgreSQL asli.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mulai, SANDI, baruBody, dok, lengkap } from './uji-bantu.js';
import { kodeTotp, langkahSekarang, cocokKode, rahasiaBaru, sandikan, bukaSandi } from './mfa.js';

let u; let admin2;
before(async () => {
  u = await mulai();
  await u.buatPengguna('sistem@uji.test', 'admin_sistem');
  await u.buatPengguna('sistem2@uji.test', 'admin_sistem');
  await u.buatPengguna('legal@uji.test', 'legal');
  await u.buatPengguna('legal2@uji.test', 'legal');
  await u.buatPengguna('pic@uji.test', 'pic', 'OPS');
  await u.buatPengguna('korban@uji.test', 'viewer');
  admin2 = await u.masuk('sistem2@uji.test');
});
after(() => u.selesai());

test('TOTP: kode RFC 6238 dan penolakan pemakaian ulang', () => {
  // Vektor uji RFC 6238 (rahasia ASCII "12345678901234567890", SHA1), 6 digit terakhir.
  const rfc = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(kodeTotp(rfc, Math.floor(59 / 30)), '287082');
  assert.equal(kodeTotp(rfc, Math.floor(1111111109 / 30)), '081804');
  const r = rahasiaBaru();
  const l = langkahSekarang();
  assert.equal(cocokKode(r, kodeTotp(r, l)), l);
  assert.equal(cocokKode(r, kodeTotp(r, l), l), null, 'langkah yang sudah dipakai ditolak');
  assert.equal(cocokKode(r, kodeTotp(r, l - 5)), null, 'kode lama ditolak');
  assert.equal(cocokKode(r, 'abcdef'), null);
  assert.equal(bukaSandi(sandikan(r)), r);
  assert.notEqual(sandikan(r), sandikan(r));
});

test('asal permintaan: lintas situs ditolak, tanpa Origin atau Origin sama diizinkan', async () => {
  const k = await u.masuk('pic@uji.test');
  const kirim = (headers) => fetch(`${u.origin}/api/v1/auth/logout`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: '{}' });
  assert.equal((await kirim({ origin: 'https://jahat.example' })).status, 403);
  assert.equal((await kirim({ 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await kirim({ origin: 'bukan url' })).status, 403);
  assert.equal((await kirim({ origin: u.origin })).status, 200);
  assert.equal((await k('GET', '/auth/saya')).status, 200); // GET tidak diperiksa
});

test('batas per akun: 5 gagal mengunci akun walau sandi benar, akun lain tidak terpengaruh, email tidak tersimpan di log', async () => {
  const k = u.klien();
  for (let i = 0; i < 5; i++) assert.equal((await k('POST', '/auth/login', { email: 'korban@uji.test', sandi: 'salah-salah' })).status, 401);
  assert.equal((await k('POST', '/auth/login', { email: 'korban@uji.test', sandi: SANDI })).status, 429);
  assert.equal((await k('POST', '/auth/login', { email: 'KORBAN@uji.test', sandi: SANDI })).status, 429, 'huruf besar tidak menghindari batas');
  assert.equal((await u.klien()('POST', '/auth/login', { email: 'pic@uji.test', sandi: SANDI })).status, 200);
  const log = await u.db.q("SELECT ringkasan FROM audit_log WHERE aksi = 'login_gagal'");
  assert.ok(log.every((r) => !String(r.ringkasan).includes('@')));
});

test('batas laju umum dan khusus ekspor', async () => {
  const k = await u.masuk('legal@uji.test');
  let status = 0;
  for (let i = 0; i < 25 && status !== 429; i++) status = (await k.mentah('GET', '/laporan/ekspor')).status;
  assert.equal(status, 429);
});

test('MFA: siapkan -> aktifkan -> login dua langkah, kode dipakai ulang ditolak', async () => {
  const k = await u.masuk('legal2@uji.test');
  assert.equal((await k('POST', '/auth/mfa/aktifkan', { kode: '123456' })).status, 409, 'harus siapkan dulu');
  const s = await k('POST', '/auth/mfa/siapkan');
  assert.equal(s.status, 200);
  assert.match(s.data.uri, /^otpauth:\/\/totp\//);
  const simpan = (await u.db.satu("SELECT mfa_rahasia FROM pengguna WHERE email = 'legal2@uji.test'")).mfa_rahasia;
  assert.ok(!simpan.includes(s.data.rahasia), 'rahasia tersimpan terenkripsi');
  assert.equal((await k('POST', '/auth/mfa/aktifkan', { kode: '000000' })).status, 401);
  assert.equal((await k('POST', '/auth/mfa/aktifkan', { kode: kodeTotp(s.data.rahasia, langkahSekarang()) })).status, 200);
  assert.equal((await k('POST', '/auth/mfa/siapkan')).status, 409, 'tidak bisa menimpa MFA aktif');

  // Login baru: sandi benar belum cukup.
  await u.db.jalankan("UPDATE pengguna SET mfa_langkah = 0 WHERE email = 'legal2@uji.test'");
  const k2 = u.klien();
  const l = await k2('POST', '/auth/login', { email: 'legal2@uji.test', sandi: SANDI });
  assert.equal(l.status, 200); assert.equal(l.data.perlu_mfa, true);
  assert.equal((await k2('GET', '/kontrak')).status, 401, 'belum masuk sebelum kode MFA');
  assert.equal((await k2('POST', '/auth/mfa/masuk', { kode: '000000' })).status, 401);
  const kode = kodeTotp(s.data.rahasia, langkahSekarang());
  assert.equal((await k2('POST', '/auth/mfa/masuk', { kode })).status, 200);
  assert.equal((await k2('GET', '/kontrak')).status, 200);
  const k3 = u.klien();
  await k3('POST', '/auth/login', { email: 'legal2@uji.test', sandi: SANDI });
  assert.equal((await k3('POST', '/auth/mfa/masuk', { kode })).status, 401, 'kode yang sama tidak bisa dipakai dua kali');
  assert.equal((await k3('POST', '/auth/mfa/masuk', { kode: kodeTotp(s.data.rahasia, langkahSekarang() + 1) })).status, 200);
});

test('MFA: 5 kode salah mengunci akun', async () => {
  await u.buatPengguna('kunci@uji.test', 'legal');
  const k = await u.masuk('kunci@uji.test');
  const s = await k('POST', '/auth/mfa/siapkan');
  await k('POST', '/auth/mfa/aktifkan', { kode: kodeTotp(s.data.rahasia, langkahSekarang()) });
  const k2 = u.klien();
  await k2('POST', '/auth/login', { email: 'kunci@uji.test', sandi: SANDI });
  for (let i = 0; i < 5; i++) assert.equal((await k2('POST', '/auth/mfa/masuk', { kode: '000000' })).status, 401);
  assert.equal((await k2('POST', '/auth/mfa/masuk', { kode: kodeTotp(s.data.rahasia, langkahSekarang() + 1) })).status, 429);
});

test('wajib MFA untuk peran istimewa (MFA_WAJIB=1): diblokir sampai aktif; PIC tidak', async () => {
  process.env.MFA_WAJIB = '1';
  try {
    const k = await u.masuk('sistem@uji.test');
    const saya = await k('GET', '/auth/saya');
    assert.equal(saya.data.wajib_mfa, true);
    const b = await k('GET', '/pengguna');
    assert.equal(b.status, 403); assert.equal(b.data.kode, 'wajib_mfa');
    const s = await k('POST', '/auth/mfa/siapkan');
    assert.equal((await k('POST', '/auth/mfa/aktifkan', { kode: kodeTotp(s.data.rahasia, langkahSekarang()) })).status, 200);
    assert.equal((await k('GET', '/pengguna')).status, 200);
    assert.equal((await (await u.masuk('pic@uji.test'))('GET', '/kontrak')).status, 200);
  } finally { delete process.env.MFA_WAJIB; }
});

test('reset MFA oleh admin lain: tidak bisa sendiri, sesi korban putus, bukan admin ditolak', async () => {
  await u.buatPengguna('target@uji.test', 'legal');
  const korban = await u.masuk('target@uji.test');
  const s = await korban('POST', '/auth/mfa/siapkan');
  await korban('POST', '/auth/mfa/aktifkan', { kode: kodeTotp(s.data.rahasia, langkahSekarang()) });
  assert.equal((await korban('GET', '/kontrak')).status, 200);
  const id = (await u.db.satu("SELECT id FROM pengguna WHERE email = 'target@uji.test'")).id;
  const idSistem2 = (await u.db.satu("SELECT id FROM pengguna WHERE email = 'sistem2@uji.test'")).id;
  assert.equal((await admin2('POST', `/pengguna/${idSistem2}/reset-mfa`)).status, 403);
  assert.equal((await (await u.masuk('pic@uji.test'))('POST', `/pengguna/${id}/reset-mfa`)).status, 403);
  assert.equal((await admin2('POST', `/pengguna/${id}/reset-mfa`)).status, 200);
  const baris = await u.db.satu('SELECT mfa_aktif, mfa_rahasia FROM pengguna WHERE id = $1', [id]);
  assert.equal(baris.mfa_aktif, false); assert.equal(baris.mfa_rahasia, null);
  assert.equal((await korban('GET', '/kontrak')).status, 401, 'sesi lama putus');
  assert.equal((await u.klien()('POST', '/auth/login', { email: 'target@uji.test', sandi: SANDI })).data.perlu_mfa, undefined);
  assert.equal((await u.db.satu("SELECT count(*)::int AS n FROM audit_log WHERE aksi = 'mfa_direset'")).n, 1);
});

test('step-up: aksi persetujuan butuh MFA segar bila pengguna memakai MFA', async () => {
  await u.buatPengguna('pembuat@uji.test', 'pic', 'OPS');
  await u.buatPengguna('penyetuju@uji.test', 'legal');
  const pic = await u.masuk('pembuat@uji.test');
  const OPS = await u.divisiId('OPS');
  const { data: kon } = await pic('POST', '/kontrak', baruBody(OPS, { ruang_lingkup: 'Uji' }));
  await pic('POST', `/kontrak/${kon.id}/dokumen`, dok('draft'));
  assert.equal((await pic('POST', `/kontrak/${kon.id}/transisi`, { ke: 'review_legal' })).status, 200, 'PIC tanpa MFA tidak terkena step-up');

  const legal = await u.masuk('penyetuju@uji.test');
  const s = await legal('POST', '/auth/mfa/siapkan');
  assert.equal((await legal('POST', '/auth/mfa/aktifkan', { kode: kodeTotp(s.data.rahasia, langkahSekarang()) })).status, 200); // mfaSegar = sekarang
  // Login baru tanpa verifikasi segar: sesi lama dibuang, sesi baru lewat MFA lalu dibuat basi.
  await u.db.jalankan("UPDATE pengguna SET mfa_langkah = 0 WHERE email = 'penyetuju@uji.test'");
  const l2 = u.klien();
  await l2('POST', '/auth/login', { email: 'penyetuju@uji.test', sandi: SANDI });
  await l2('POST', '/auth/mfa/masuk', { kode: kodeTotp(s.data.rahasia, langkahSekarang()) });
  await u.db.jalankan(`UPDATE sesi SET data = jsonb_set(data, '{mfaSegar}', '1') WHERE data->>'penggunaId' = (SELECT id::text FROM pengguna WHERE email = 'penyetuju@uji.test')`);
  const tolakStep = await l2('POST', `/kontrak/${kon.id}/transisi`, { ke: 'menunggu_ttd' });
  assert.equal(tolakStep.status, 403); assert.equal(tolakStep.data.kode, 'perlu_mfa_ulang');
  assert.equal((await l2('POST', '/auth/mfa/verifikasi', { kode: '000000' })).status, 401);
  await u.db.jalankan("UPDATE pengguna SET mfa_langkah = 0 WHERE email = 'penyetuju@uji.test'");
  assert.equal((await l2('POST', '/auth/mfa/verifikasi', { kode: kodeTotp(s.data.rahasia, langkahSekarang()) })).status, 200);
  assert.equal((await l2('POST', `/kontrak/${kon.id}/transisi`, { ke: 'menunggu_ttd' })).status, 200);
});
