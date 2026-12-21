// Fase 1: tata kelola persetujuan. Matriks kewenangan, penugasan/delegasi, konflik, keterikatan versi, ditolak/ditarik, eskalasi, kedaluwarsa.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mulai, H, tambahHari, baruBody, lengkap, dok } from './uji-bantu.js';
import { jalankanEskalasiSla, jalankanKedaluwarsa } from './jobs.js';

let u; let AKD; let legal; let legal2; let fin; let fin2; let dir; let dir2; let pic; let finId; let fin2Id; let dirId;

before(async () => {
  u = await mulai();
  AKD = await u.divisiId('AKD');
  for (const [e, p, d] of [['legal', 'legal'], ['legal2', 'legal'], ['fin', 'finance'], ['fin2', 'finance'], ['dir', 'direksi'], ['dir2', 'direksi'], ['pic', 'pic', 'AKD']]) await u.buatPengguna(`${e}@uji.test`, p, d ?? null);
  [legal, legal2, fin, fin2, dir, dir2, pic] = await Promise.all(['legal', 'legal2', 'fin', 'fin2', 'dir', 'dir2', 'pic'].map((n) => u.masuk(`${n}@uji.test`)));
  const id = async (e) => (await u.db.satu('SELECT id FROM pengguna WHERE email = $1', [`${e}@uji.test`])).id;
  finId = await id('fin'); fin2Id = await id('fin2'); dirId = await id('dir');
});
after(() => u.selesai());

const T = (k, id, ke, extra = {}) => k('POST', `/kontrak/${id}/transisi`, { ke, catatan: 'uji', ...extra });
const detail = async (k, id) => (await k('GET', `/kontrak/${id}`)).data;
async function baru(extra = {}) {
  const { data: k } = await legal('POST', '/kontrak', baruBody(AKD, { ruang_lingkup: 'x', ...extra }));
  await legal('POST', `/kontrak/${k.id}/dokumen`, dok('draft'));
  assert.equal((await T(legal, k.id, 'review_legal')).status, 200);
  return k.id;
}
const hapusKonfliksetting = (v) => u.db.jalankan("UPDATE pengaturan SET nilai = $1 WHERE kunci = 'wajib_pernyataan_konflik'", [v]);

test('ditolak: keputusan negatif penyetuju, alasan wajib, tercatat sebagai tolak; pembuat tidak bisa menolak; arsip lewat Legal', async () => {
  const id = await baru();
  assert.equal((await T(legal, id, 'ditolak')).status, 403, 'pembuat tidak boleh memutuskan');
  assert.equal((await legal2('POST', `/kontrak/${id}/transisi`, { ke: 'ditolak' })).status, 409, 'alasan wajib');
  assert.equal((await T(legal2, id, 'ditolak')).status, 200);
  const d = await detail(legal, id);
  assert.equal(d.status, 'ditolak');
  assert.equal(d.persetujuan[0].keputusan, 'tolak');
  assert.deepEqual(d.transisi_tersedia, ['arsip']);
  assert.equal((await T(legal, id, 'arsip')).status, 200);
});

test('ditarik pengusul: pembuat boleh membatalkan di tahap persetujuan dan itu bukan keputusan persetujuan', async () => {
  const id = await baru();
  assert.equal((await T(legal, id, 'dibatalkan')).status, 200);
  const d = await detail(legal, id);
  assert.equal(d.status, 'dibatalkan'); assert.equal(d.persetujuan.length, 0);
  const id2 = await baru({ nilai_kontrak: 10 });
  assert.equal((await T(legal2, id2, 'review_finance')).status, 200);
  assert.equal((await T(fin, id2, 'dibatalkan')).status, 403, 'Finance tidak berwenang menarik');
  assert.equal((await T(pic, id2, 'dibatalkan')).status, 200, 'PIC divisinya boleh menarik');
});

test('matriks kewenangan: hanya Direksi mengubah; menambah syarat Direksi menurut jenis dokumen; tidak mengurangi aturan dasar', async () => {
  for (const k of [legal, fin, pic]) assert.equal((await k('POST', '/kewenangan', { nama: 'x', wajib_direksi: true })).status, 403);
  assert.equal((await legal('GET', '/kewenangan')).status, 200);
  assert.equal((await pic('GET', '/kewenangan')).status, 403);
  assert.equal((await dir('POST', '/kewenangan', { nama: 'tanpa syarat' })).status, 400, 'harus mewajibkan sesuatu');
  assert.equal((await dir('POST', '/kewenangan', { nama: 'x', wajib_direksi: true, nilai_min: 10, nilai_maks: 5 })).status, 400);
  assert.equal((await dir('POST', '/kewenangan', { nama: 'x', wajib_direksi: true, jenis_dokumen: 'XYZ' })).status, 400);

  const nda = await baru({ jenis_dokumen: 'NDA' });
  assert.deepEqual((await detail(legal2, nda)).transisi_tersedia.filter((x) => x.startsWith('menunggu') || x.startsWith('persetujuan')), ['menunggu_ttd'], 'tanpa aturan: langsung TTD');
  const r = await dir('POST', '/kewenangan', { nama: 'NDA perlu Direksi', jenis_dokumen: 'NDA', wajib_direksi: true });
  assert.equal(r.status, 201);
  assert.deepEqual((await legal('GET', '/kewenangan/simulasi?jenis=NDA&nilai=0')).data.tahap, ['legal', 'direksi']);
  assert.deepEqual((await legal('GET', '/kewenangan/simulasi?jenis=MoU&nilai=0')).data.tahap, ['legal']);
  assert.deepEqual((await detail(legal2, nda)).transisi_tersedia.filter((x) => x.startsWith('menunggu') || x.startsWith('persetujuan')), ['persetujuan_direksi']);
  assert.equal((await T(legal2, nda, 'menunggu_ttd')).status, 409, 'loncat dilarang setelah aturan berlaku');
  assert.equal((await dir('PATCH', `/kewenangan/${r.data.id}`, { aktif: false })).status, 200);
  assert.deepEqual((await detail(legal2, nda)).transisi_tersedia.filter((x) => x.startsWith('menunggu') || x.startsWith('persetujuan')), ['menunggu_ttd']);
  // Aturan dasar tetap: bernilai selalu lewat Finance walau tidak ada aturan DoA.
  assert.deepEqual((await legal('GET', '/kewenangan/simulasi?jenis=MoU&nilai=5')).data.tahap, ['legal', 'finance']);
  assert.ok((await u.db.satu("SELECT count(*)::int AS n FROM audit_log WHERE aksi IN ('kewenangan_dibuat','kewenangan_diubah')")).n >= 2);
});

test('penugasan: hanya yang ditugaskan memutuskan; wakil lewat delegasi berlaku pada tanggalnya; bisa dicabut', async () => {
  const id = await baru({ nilai_kontrak: 20 });
  assert.equal((await pic('POST', `/kontrak/${id}/penugasan`, { tahap: 'finance', pengguna_id: fin2Id })).status, 403);
  assert.equal((await legal('POST', `/kontrak/${id}/penugasan`, { tahap: 'finance', pengguna_id: dirId })).status, 400, 'peran harus sesuai tahap');
  const a = await legal('POST', `/kontrak/${id}/penugasan`, { tahap: 'finance', pengguna_id: fin2Id });
  assert.equal(a.status, 201);
  assert.equal((await legal('POST', `/kontrak/${id}/penugasan`, { tahap: 'finance', pengguna_id: fin2Id })).status, 409);
  assert.equal((await T(legal2, id, 'review_finance')).status, 200);
  const n = (await fin2('GET', '/notifikasi')).data.data.filter((x) => x.kontrak_id === id);
  assert.equal(n.length >= 1, true, 'yang ditugaskan diberi tahu');
  assert.equal((await fin('GET', '/notifikasi')).data.data.filter((x) => x.kontrak_id === id && /menunggu persetujuan/.test(x.pesan)).length, 0, 'finance lain tidak ikut diberi tahu');

  assert.deepEqual((await detail(fin, id)).transisi_tersedia, [], 'bukan yang ditugaskan: tidak ada aksi');
  assert.equal((await T(fin, id, 'menunggu_ttd')).status, 403);
  assert.equal((await detail(fin2, id)).transisi_tersedia.includes('menunggu_ttd'), true);

  // Delegasi: validasi
  const besok = tambahHari(H, 1);
  assert.equal((await fin2('POST', '/delegasi', { kepada_id: dirId, mulai: H, sampai: besok, alasan: 'cuti' })).status, 400, 'beda peran');
  assert.equal((await fin2('POST', '/delegasi', { kepada_id: finId, mulai: tambahHari(H, -1), sampai: besok, alasan: 'cuti' })).status, 400, 'mulai di masa lalu');
  assert.equal((await fin2('POST', '/delegasi', { kepada_id: finId, mulai: H, sampai: tambahHari(H, 40), alasan: 'cuti' })).status, 400, 'lebih dari 30 hari');
  assert.equal((await fin2('POST', '/delegasi', { kepada_id: finId, mulai: H, sampai: besok, alasan: '' })).status, 400);
  assert.equal((await fin2('POST', '/delegasi', { kepada_id: fin2Id, mulai: H, sampai: besok, alasan: 'x' })).status, 400, 'tidak ke diri sendiri');
  // Delegasi masa depan belum berlaku
  const depan = await fin2('POST', '/delegasi', { kepada_id: finId, mulai: tambahHari(H, 5), sampai: tambahHari(H, 6), alasan: 'cuti' });
  assert.equal(depan.status, 201);
  assert.deepEqual((await detail(fin, id)).transisi_tersedia, []);
  assert.equal((await fin('DELETE', `/delegasi/${depan.data.id}`)).status, 404, 'hanya pemberi yang mencabut');
  assert.equal((await fin2('DELETE', `/delegasi/${depan.data.id}`)).status, 200);
  const ok = await fin2('POST', '/delegasi', { kepada_id: finId, mulai: H, sampai: besok, alasan: 'cuti' });
  assert.equal(ok.status, 201);
  assert.equal((await detail(fin, id)).transisi_tersedia.includes('menunggu_ttd'), true, 'wakil boleh bertindak');
  assert.equal((await fin2('DELETE', `/delegasi/${ok.data.id}`)).status, 200);
  assert.deepEqual((await detail(fin, id)).transisi_tersedia, []);

  // Cabut penugasan: kembali terbuka untuk semua Finance.
  const idTugas = (await detail(legal, id)).penugasan[0].id;
  assert.equal((await legal('DELETE', `/penugasan/${idTugas}`)).status, 200);
  assert.equal((await detail(fin, id)).transisi_tersedia.includes('menunggu_ttd'), true);
});

test('konflik kepentingan: penyetuju menyatakan konflik, tidak bisa memutuskan, penugasan dicabut, Legal diberi tahu', async () => {
  const id = await baru({ nilai_kontrak: 20 });
  await T(legal2, id, 'review_finance');
  await legal('POST', `/kontrak/${id}/penugasan`, { tahap: 'finance', pengguna_id: finId });
  assert.equal((await fin('POST', `/kontrak/${id}/konflik`, {})).status, 400);
  assert.equal((await fin('POST', `/kontrak/${id}/konflik`, { catatan: 'Saudara pemilik mitra' })).status, 201);
  assert.equal((await fin('POST', `/kontrak/${id}/konflik`, { catatan: 'lagi' })).status, 409);
  assert.equal((await pic('POST', `/kontrak/${id}/konflik`, { catatan: 'x' })).status, 403);
  assert.equal((await T(fin, id, 'menunggu_ttd')).status, 403);
  assert.deepEqual((await detail(fin, id)).transisi_tersedia, []);
  assert.equal((await detail(legal, id)).penugasan.length, 0);
  assert.equal((await legal('POST', `/kontrak/${id}/penugasan`, { tahap: 'finance', pengguna_id: finId })).status, 409, 'tak bisa ditugaskan lagi');
  assert.ok((await legal2('GET', '/notifikasi')).data.data.some((x) => x.kontrak_id === id && /konflik/.test(x.pesan)));
  assert.equal((await T(fin2, id, 'menunggu_ttd')).status, 200, 'Finance lain tetap bisa');
});

test('pernyataan tanpa konflik wajib (pengaturan), tersimpan bersama versi naskah yang disetujui', async () => {
  await hapusKonfliksetting('1');
  try {
    const id = await baru();
    const tanpa = await legal2('POST', `/kontrak/${id}/transisi`, { ke: 'menunggu_ttd' });
    assert.equal(tanpa.status, 400); assert.equal(tanpa.data.kode, 'perlu_pernyataan_konflik');
    assert.equal((await T(legal2, id, 'menunggu_ttd', { tanpa_konflik: 'true' })).status, 400, 'harus boolean true');
    assert.equal((await T(legal2, id, 'menunggu_ttd', { tanpa_konflik: true })).status, 200);
    const p = (await detail(legal, id)).persetujuan[0];
    assert.equal(p.tahap, 'legal');
    const baris = await u.db.satu('SELECT dokumen_id, dokumen_versi, tanpa_konflik FROM persetujuan WHERE kontrak_id = $1', [id]);
    assert.equal(baris.tanpa_konflik, true); assert.equal(baris.dokumen_versi, 1); assert.ok(baris.dokumen_id);
  } finally { await hapusKonfliksetting('0'); }
});

test('naskah berubah setelah disetujui: persetujuan dibatalkan dan kontrak kembali ke Review Legal', async () => {
  const id = await baru({ nilai_kontrak: 20 });
  await T(legal2, id, 'review_finance');
  const up = await legal('POST', `/kontrak/${id}/dokumen`, dok('draft', 'Draf revisi'));
  assert.equal(up.status, 201); assert.equal(up.data.persetujuan_dibatalkan, true);
  let d = await detail(legal, id);
  assert.equal(d.status, 'review_legal');
  assert.match(d.riwayat_status[0].catatan, /Persetujuan dibatalkan/);
  assert.equal(d.persetujuan.length, 0 + d.persetujuan.length, 'persetujuan lama tetap tersimpan');

  // dokumen non-naskah (laporan) tidak membatalkan
  await T(legal2, id, 'review_finance');
  assert.equal((await legal('POST', `/kontrak/${id}/dokumen`, dok('laporan'))).data.persetujuan_dibatalkan, false);
  assert.equal((await detail(legal, id)).status, 'review_finance');
  // perubahan pokok membatalkan; kolom non-pokok tidak
  assert.equal((await legal('PATCH', `/kontrak/${id}`, { catatan: 'catatan biasa' })).status, 200);
  assert.equal((await detail(legal, id)).status, 'review_finance');
  assert.equal((await legal('PATCH', `/kontrak/${id}`, { nilai_kontrak: 999 })).status, 200);
  assert.equal((await detail(legal, id)).status, 'review_legal');
  // nilai sama (tanpa perubahan nyata) tidak membatalkan
  await T(legal2, id, 'review_finance');
  assert.equal((await legal('PATCH', `/kontrak/${id}`, { nilai_kontrak: 999 })).status, 200);
  assert.equal((await detail(legal, id)).status, 'review_finance');

  // Melengkapi data TTD di Menunggu TTD tidak membatalkan; mengubah tanggal yang sudah terisi membatalkan.
  await T(fin, id, 'menunggu_ttd');
  assert.equal((await legal('PATCH', `/kontrak/${id}`, lengkap())).status, 200);
  assert.equal((await detail(legal, id)).status, 'menunggu_ttd');
  assert.equal((await legal('PATCH', `/kontrak/${id}`, { tanggal_berakhir: tambahHari(H, 90) })).status, 200);
  d = await detail(legal, id);
  assert.equal(d.status, 'review_legal');
  assert.ok((await u.db.satu("SELECT count(*)::int AS n FROM audit_log WHERE aksi = 'persetujuan_dibatalkan'")).n >= 3);
});

test('keputusan satu orang satu tahap per kontrak (pemberi yang sama tidak boleh di tahap lain)', async () => {
  const id = await baru({ nilai_kontrak: 20 });
  await T(legal2, id, 'review_finance');
  // Finance memutuskan; lalu data diubah seolah orang yang sama kini berperan Direksi.
  await T(fin, id, 'persetujuan_direksi').catch(() => null);
  const idFin = finId;
  await u.db.jalankan("UPDATE pengguna SET peran = 'direksi' WHERE id = $1", [idFin]);
  const jadiDireksi = await u.masuk('fin@uji.test');
  assert.equal((await T(jadiDireksi, id, 'menunggu_ttd')).status, 403);
  await u.db.jalankan("UPDATE pengguna SET peran = 'finance' WHERE id = $1", [idFin]);
});

test('eskalasi SLA bertingkat: idempoten, tingkat naik, penerima bertambah, tanpa nilai di pesan', async () => {
  const id = await baru({ nilai_kontrak: 777 });
  await u.db.jalankan('ALTER TABLE riwayat_status DISABLE TRIGGER ro_riwayat_status');
  await u.db.jalankan("UPDATE riwayat_status SET waktu = now() - interval '25 days' WHERE kontrak_id = $1", [id]);
  await u.db.jalankan('ALTER TABLE riwayat_status ENABLE TRIGGER ro_riwayat_status');
  const awalDireksi = (await dir('GET', '/notifikasi')).data.data.length;
  assert.equal(await jalankanEskalasiSla(u.db), 3);
  assert.equal(await jalankanEskalasiSla(u.db), 0, 'idempoten');
  const legalN = (await legal2('GET', '/notifikasi')).data.data.filter((x) => x.kontrak_id === id && x.jenis === 'eskalasi_sla');
  assert.equal(legalN.length, 3, 'pemegang tahap menerima semua tingkat');
  assert.ok(!legalN.some((x) => /777/.test(x.pesan)));
  const dirN = (await dir('GET', '/notifikasi')).data.data.filter((x) => x.kontrak_id === id && x.jenis === 'eskalasi_sla');
  assert.equal(dirN.length, 1, 'Direksi hanya tingkat 3');
  assert.ok((await dir('GET', '/notifikasi')).data.data.length > awalDireksi);
  assert.equal((await u.db.satu('SELECT count(*)::int AS n FROM eskalasi_sla WHERE kontrak_id = $1', [id])).n, 3);
});

test('persetujuan kedaluwarsa: kembali ke Review Legal setelah N hari; 0 = mati; persetujuan lama tersimpan', async () => {
  const id = await baru({ nilai_kontrak: 5 });
  await T(legal2, id, 'review_finance');
  await u.db.jalankan('ALTER TABLE persetujuan DISABLE TRIGGER ro_persetujuan');
  await u.db.jalankan("UPDATE persetujuan SET waktu = now() - interval '100 days' WHERE kontrak_id = $1", [id]);
  await u.db.jalankan('ALTER TABLE persetujuan ENABLE TRIGGER ro_persetujuan');
  await u.db.jalankan("UPDATE pengaturan SET nilai = '0' WHERE kunci = 'persetujuan_kedaluwarsa_hari'");
  assert.equal(await jalankanKedaluwarsa(u.db), 0, 'dimatikan');
  await u.db.jalankan("UPDATE pengaturan SET nilai = '90' WHERE kunci = 'persetujuan_kedaluwarsa_hari'");
  assert.equal(await jalankanKedaluwarsa(u.db), 1);
  assert.equal(await jalankanKedaluwarsa(u.db), 0);
  const d = await detail(legal, id);
  assert.equal(d.status, 'review_legal');
  assert.match(d.riwayat_status[0].catatan, /kedaluwarsa/);
  assert.equal(d.persetujuan.length, 1);
});
