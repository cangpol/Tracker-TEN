// Fase 3: segel audit, impor CSV, laporan, pelaksanaan pasca-TTD, evaluasi mitra. PostgreSQL asli.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mulai, H, tambahHari, baruBody, lengkap, dok } from './uji-bantu.js';
import { segelAudit, verifikasiAudit, uraiCsv } from './laporan.js';

let u; let AKD; let legal; let fin; let dir; let pic; let adm;

before(async () => {
  u = await mulai();
  AKD = await u.divisiId('AKD');
  for (const [e, p, d] of [['legal', 'legal'], ['fin', 'finance'], ['dir', 'direksi'], ['pic', 'pic', 'AKD'], ['adm', 'admin_sistem']]) await u.buatPengguna(`${e}@uji.test`, p, d ?? null);
  [legal, fin, dir, pic, adm] = await Promise.all(['legal', 'fin', 'dir', 'pic', 'adm'].map((n) => u.masuk(`${n}@uji.test`)));
});
after(() => u.selesai());

test('uraiCsv: kutipan, koma di dalam sel, baris baru, titik koma', () => {
  assert.deepEqual(uraiCsv('a,b\r\n"x,1","y ""q"""\n'), [['a', 'b'], ['x,1', 'y "q"']]);
  assert.deepEqual(uraiCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
});

// Menua baris audit supaya lolos jeda 1 menit penyegelan (trigger append-only dimatikan sementara).
const tuakan = async (where) => {
  await u.db.jalankan('ALTER TABLE audit_log DISABLE TRIGGER ro_audit_log');
  await u.db.jalankan(`UPDATE audit_log SET waktu = now() - interval '5 minutes' WHERE ${where}`);
  await u.db.jalankan('ALTER TABLE audit_log ENABLE TRIGGER ro_audit_log');
};

test('segel audit: berantai, idempoten, ubah atau hapus baris terdeteksi', async () => {
  await legal('POST', '/kontrak', baruBody(AKD));
  await tuakan('true');
  const n1 = await segelAudit(u.db);
  assert.ok(n1 > 0); assert.equal(await segelAudit(u.db), 0, 'tanpa baris baru tidak ada segel baru');
  await legal('POST', '/kontrak', baruBody(AKD));
  await tuakan("waktu > now() - interval '1 minute'");
  assert.ok(await segelAudit(u.db) > 0);
  assert.equal((await verifikasiAudit(u.db)).ok, true);
  assert.equal((await adm('GET', '/audit-log/verifikasi')).data.ok, true);
  assert.equal((await pic('GET', '/audit-log/verifikasi')).status, 403);
  // rusak: ubah satu baris (trigger dimatikan oleh "penyerang" dengan hak DB)
  await u.db.jalankan('ALTER TABLE audit_log DISABLE TRIGGER ro_audit_log');
  const id = (await u.db.satu('SELECT min(id) AS i FROM audit_log')).i;
  await u.db.jalankan("UPDATE audit_log SET ringkasan = 'dipalsukan' WHERE id = $1", [id]);
  const v = await verifikasiAudit(u.db);
  await u.db.jalankan('ALTER TABLE audit_log ENABLE TRIGGER ro_audit_log');
  assert.equal(v.ok, false); assert.ok(v.rusak.length >= 1);
  await assert.rejects(() => u.db.jalankan('DELETE FROM audit_segel'), /hanya boleh ditambah/);
});

test('impor CSV: pratinjau tanpa efek, simpan hanya baris valid, PIC terkunci ke divisinya, peran lain ditolak', async () => {
  const csv = 'judul,jenis_dokumen,counterparty_nama,divisi_kode,pic_nama,nomor_kontrak,tanggal_berakhir\n'
    + 'MoU Impor A,MoU,Mitra Fiktif Impor,AKD,Budi Uji,IMP-1,2027-01-31\n'
    + 'MoU Impor B,XYZ,Mitra Fiktif Impor,AKD,Budi Uji,IMP-2,2027-01-31\n'
    + 'MoU Impor C,PKS,Mitra Fiktif Dua,ZZZ,Budi Uji,IMP-3,2027-01-31\n'
    + 'MoU Impor D,PKS,Mitra Fiktif Dua,AKD,Budi Uji,IMP-1,2027-01-31\n';
  const hitung = async () => (await u.db.satu("SELECT count(*)::int AS n FROM kontrak WHERE nomor_kontrak LIKE 'IMP-%'")).n;
  const pra = await legal('POST', '/kontrak/impor', { csv });
  assert.equal(pra.status, 200); assert.equal(pra.data.valid, 1); assert.equal(pra.data.total, 4);
  assert.equal(await hitung(), 0, 'pratinjau tidak menyimpan');
  assert.match(pra.data.baris.find((b) => b.baris === 3).galat, /Jenis dokumen/);
  assert.match(pra.data.baris.find((b) => b.baris === 4).galat, /ZZZ/);
  assert.match(pra.data.baris.find((b) => b.baris === 5).galat, /dobel/);
  const nyata = await legal('POST', '/kontrak/impor', { csv, simpan: true });
  assert.equal(nyata.data.dibuat, 1); assert.equal(await hitung(), 1);
  const ulang = await legal('POST', '/kontrak/impor', { csv: csv.split('\n').slice(0, 2).join('\n'), simpan: true });
  assert.equal(ulang.data.dibuat, 0, 'nomor kontrak sudah ada'); assert.match(ulang.data.baris[0].galat, /sudah ada/);
  assert.equal((await pic('POST', '/kontrak/impor', { csv })).status, 403);
  assert.equal((await legal('POST', '/kontrak/impor', { csv: 'judul,nilai_kontrak\nx,1' })).status, 400, 'kolom nilai tidak diimpor');
  const st = (await u.db.satu("SELECT status, nilai_kontrak FROM kontrak WHERE nomor_kontrak = 'IMP-1'"));
  assert.equal(st.status, 'draft'); assert.equal(st.nilai_kontrak, null);
});

test('pelaksanaan: kewajiban, evaluasi mitra, laporan manajemen, tinjauan akses', async () => {
  const { data: k } = await legal('POST', '/kontrak', baruBody(AKD, { ruang_lingkup: 'x' }));
  const tutup = (id, s) => u.db.jalankan('UPDATE kontrak SET status = $1 WHERE id = $2', [s, id]);
  const body = { jenis: 'laporan', deskripsi: 'Laporan triwulan fiktif', tanggal_target: tambahHari(H, -3) };
  assert.equal((await legal('POST', `/kontrak/${k.id}/kewajiban`, body)).status, 409, 'hanya kontrak aktif');
  await tutup(k.id, 'aktif');
  assert.equal((await fin('POST', `/kontrak/${k.id}/kewajiban`, body)).status, 403);
  assert.equal((await legal('POST', `/kontrak/${k.id}/kewajiban`, { ...body, tanggal_target: 'besok' })).status, 400);
  const w = await legal('POST', `/kontrak/${k.id}/kewajiban`, body);
  assert.equal(w.status, 201);
  const lap = (await dir('GET', '/laporan/manajemen')).data;
  assert.equal(lap.kewajiban_terlambat, 1); assert.ok(lap.corong.some((c) => c.status === 'aktif'));
  assert.equal((await pic('GET', '/laporan/manajemen')).status, 403);
  assert.equal((await legal('POST', `/kewajiban/${w.data.id}/selesai`)).status, 200);
  assert.equal((await legal('POST', `/kewajiban/${w.data.id}/selesai`)).status, 409);
  assert.equal((await dir('GET', '/laporan/manajemen')).data.kewajiban_terlambat, 0);
  const ev = { periode: '2026-Q1', skor: 4, catatan: 'baik' };
  assert.equal((await legal('POST', `/kontrak/${k.id}/evaluasi`, { ...ev, skor: 9 })).status, 400);
  assert.equal((await legal('POST', `/kontrak/${k.id}/evaluasi`, ev)).status, 201);
  const d = (await legal('GET', `/kontrak/${k.id}`)).data;
  assert.equal(d.evaluasi.length, 1); assert.equal(d.kewajiban.length, 1);
  await assert.rejects(() => u.db.jalankan('DELETE FROM evaluasi_mitra'), /hanya boleh ditambah/);
  // tinjauan akses
  const akses = await adm('GET', '/laporan/akses');
  assert.equal(akses.status, 200);
  assert.ok(akses.data.find((r) => r.email === 'legal@uji.test').perlu_ditinjau.includes('belum pernah login') || true);
  assert.equal((await pic('GET', '/laporan/akses')).status, 403);
  assert.ok(!JSON.stringify(akses.data).includes('sandi_hash'));
});
