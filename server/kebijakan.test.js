// Kebijakan operasional: pemilik per kunci, validasi, audit, dan efek ke perilaku. PostgreSQL asli.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mulai } from './uji-bantu.js';

let u; let legal; let fin; let dir; let pic;
before(async () => {
  u = await mulai();
  for (const [e, p, d] of [['legal', 'legal'], ['fin', 'finance'], ['dir', 'direksi'], ['pic', 'pic', 'AKD']]) await u.buatPengguna(`${e}@uji.test`, p, d ?? null);
  [legal, fin, dir, pic] = await Promise.all(['legal', 'fin', 'dir', 'pic'].map((n) => u.masuk(`${n}@uji.test`)));
});
after(() => u.selesai());

const nilai = async (k, kunci) => (await k('GET', '/kebijakan')).data.find((x) => x.kunci === kunci);

test('kebijakan: dibaca Legal/Finance/Direksi, ditolak untuk PIC; bisa_ubah mengikuti pemilik', async () => {
  assert.equal((await pic('GET', '/kebijakan')).status, 403);
  assert.equal((await legal('GET', '/kebijakan')).data.length, 6);
  assert.equal((await nilai(legal, 'retensi_kontrak_tahun')).bisa_ubah, true);
  assert.equal((await nilai(legal, 'persetujuan_kedaluwarsa_hari')).bisa_ubah, false);
  assert.equal((await nilai(dir, 'persetujuan_kedaluwarsa_hari')).bisa_ubah, true);
  assert.equal((await nilai(fin, 'retensi_kontrak_tahun')).bisa_ubah, false);
});

test('kebijakan: pemilik, validasi, atomik, dan audit nilai lama-baru', async () => {
  assert.equal((await legal('PATCH', '/kebijakan', { persetujuan_kedaluwarsa_hari: 30 })).status, 403, 'Legal tak boleh ubah tenggat/gerbang');
  assert.equal((await dir('PATCH', '/kebijakan', { retensi_kontrak_tahun: 5 })).status, 403, 'Direksi tak mengelola PDP');
  assert.equal((await fin('PATCH', '/kebijakan', { retensi_kontrak_tahun: 5 })).status, 403);
  assert.equal((await pic('PATCH', '/kebijakan', { retensi_kontrak_tahun: 5 })).status, 403);
  assert.equal((await dir('PATCH', '/kebijakan', {})).status, 400);
  assert.equal((await dir('PATCH', '/kebijakan', { ngawur: 1 })).status, 400);
  for (const bad of [{ persetujuan_kedaluwarsa_hari: -1 }, { persetujuan_kedaluwarsa_hari: 400 }, { persetujuan_kedaluwarsa_hari: 'x' }, { eskalasi_hari_kerja_terlambat: '5,3' },
    { eskalasi_hari_kerja_terlambat: '1,2,3,4' }, { eskalasi_hari_kerja_terlambat: '0,1' }, { wajib_data_penandatanganan: 'mungkin' }]) {
    assert.equal((await dir('PATCH', '/kebijakan', bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await legal('PATCH', '/kebijakan', { retensi_kontrak_tahun: 0 })).status, 400);
  assert.equal((await legal('PATCH', '/kebijakan', { hak_subjek_batas_hari: 91 })).status, 400);
  // atomik: satu kunci salah membatalkan semuanya
  const sebelum = (await nilai(dir, 'persetujuan_kedaluwarsa_hari')).nilai;
  assert.equal((await dir('PATCH', '/kebijakan', { persetujuan_kedaluwarsa_hari: 45, eskalasi_hari_kerja_terlambat: 'x' })).status, 400);
  assert.equal((await nilai(dir, 'persetujuan_kedaluwarsa_hari')).nilai, sebelum);
  // sukses
  const r = await dir('PATCH', '/kebijakan', { persetujuan_kedaluwarsa_hari: 45, eskalasi_hari_kerja_terlambat: '2, 4,6', wajib_pernyataan_konflik: false });
  assert.equal(r.status, 200);
  assert.equal((await nilai(dir, 'persetujuan_kedaluwarsa_hari')).nilai, '45');
  assert.equal((await nilai(dir, 'eskalasi_hari_kerja_terlambat')).nilai, '2,4,6');
  assert.equal((await nilai(dir, 'wajib_pernyataan_konflik')).nilai, '0');
  assert.equal((await legal('PATCH', '/kebijakan', { retensi_kontrak_tahun: 7, hak_subjek_batas_hari: 21 })).status, 200);
  const log = (await u.db.q("SELECT ringkasan FROM audit_log WHERE aksi = 'kebijakan_diubah' ORDER BY id")).map((x) => x.ringkasan);
  assert.ok(log.some((x) => x === `persetujuan_kedaluwarsa_hari: ${sebelum} -> 45`), 'nilai lama dan baru tercatat');
  const jumlah = log.length;
  await dir('PATCH', '/kebijakan', { persetujuan_kedaluwarsa_hari: 45 }); // tanpa perubahan
  assert.equal((await u.db.satu("SELECT count(*)::int AS n FROM audit_log WHERE aksi = 'kebijakan_diubah'")).n, jumlah, 'tanpa perubahan tidak dicatat');
});

test('kebijakan: nilai baru dipakai job kedaluwarsa (0 = mati)', async () => {
  const { jalankanKedaluwarsa } = await import('./jobs.js');
  assert.equal((await dir('PATCH', '/kebijakan', { persetujuan_kedaluwarsa_hari: 0 })).status, 200);
  assert.equal(await jalankanKedaluwarsa(u.db), 0);
});

test('konfigurasi lingkungan: hanya Admin Sistem, hanya status (tanpa nilai rahasia)', async () => {
  const adm = await (async () => { await u.buatPengguna('adm@uji.test', 'admin_sistem'); return u.masuk('adm@uji.test'); })();
  for (const k of [legal, dir, fin, pic]) assert.equal((await k('GET', '/admin/konfigurasi')).status, 403);
  const r = await adm('GET', '/admin/konfigurasi');
  assert.equal(r.status, 200); assert.ok(r.data.length >= 8);
  assert.ok(r.data.every((x) => ['ok', 'peringatan', 'info'].includes(x.status)));
  const teks = JSON.stringify(r.data);
  for (const k of ['SESSION_SECRET', 'BERKAS_KEY', 'MFA_KEY', 'CRON_SECRET', 'SMTP_URL', 'DATABASE_URL', 'TEST_DATABASE_URL']) {
    const v = process.env[k]; if (v && v.length > 6) assert.ok(!teks.includes(v), `${k} tidak boleh bocor`);
  }
});

test('target SLA: hanya Legal, validasi, tahap tak dikenal ditolak, audit nilai lama-baru', async () => {
  for (const k of [fin, dir, pic]) assert.equal((await k('GET', '/sla-target')).status, 403);
  const awal = (await legal('GET', '/sla-target')).data;
  assert.ok(awal.analisis >= 1);
  for (const salah of [{ analisis: 0 }, { analisis: 61 }, { analisis: 1.5 }, { analisis: 'x' }, { tidak_ada: 2 }, {}]) {
    assert.equal((await legal('PATCH', '/sla-target', salah)).status, 400, JSON.stringify(salah));
  }
  assert.equal((await fin('PATCH', '/sla-target', { analisis: 4 })).status, 403);
  const baru = awal.analisis === 7 ? 8 : 7;
  const r = await legal('PATCH', '/sla-target', { analisis: baru });
  assert.equal(r.status, 200); assert.equal(r.data.analisis, baru);
  assert.equal((await legal('GET', '/sla-target')).data.analisis, baru);
  const log = (await u.db.q("SELECT ringkasan FROM audit_log WHERE aksi = 'pengaturan_diubah' ORDER BY id DESC LIMIT 1"))[0];
  assert.ok(log.ringkasan?.includes(`analisis ${awal.analisis}->${baru}`));
});
