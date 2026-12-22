// Fase 2: entitas dan nomor registrasi, due diligence, penandatanganan. PostgreSQL asli.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mulai, H, tambahHari, baruBody, lengkap, dok } from './uji-bantu.js';

let u; let AKD; let legal; let legal2; let fin; let dir; let pic;

before(async () => {
  u = await mulai();
  AKD = await u.divisiId('AKD');
  for (const [e, p, d] of [['legal', 'legal'], ['legal2', 'legal'], ['fin', 'finance'], ['dir', 'direksi'], ['pic', 'pic', 'AKD']]) await u.buatPengguna(`${e}@uji.test`, p, d ?? null);
  [legal, legal2, fin, dir, pic] = await Promise.all(['legal', 'legal2', 'fin', 'dir', 'pic'].map((n) => u.masuk(`${n}@uji.test`)));
});
after(() => u.selesai());

const T = (k, id, ke, extra = {}) => k('POST', `/kontrak/${id}/transisi`, { ke, catatan: 'uji', ...extra });
const detail = async (k, id) => (await k('GET', `/kontrak/${id}`)).data;
const setel = (kunci, nilai) => u.db.jalankan('UPDATE pengaturan SET nilai = $1 WHERE kunci = $2', [nilai, kunci]);
async function draft(extra = {}) {
  const { data: k } = await legal('POST', '/kontrak', baruBody(AKD, { ruang_lingkup: 'x', ...extra }));
  await legal('POST', `/kontrak/${k.id}/dokumen`, dok('draft'));
  return k.id;
}

test('nomor registrasi: terbit sekali saat diajukan ke Legal, format ENTITAS/JENIS/TAHUN/URUT, urut per entitas per tahun', async () => {
  const a = await draft({ jenis_dokumen: 'PKS' });
  assert.equal((await detail(legal, a)).nomor_registrasi, null, 'belum terbit di draft');
  await T(legal, a, 'review_legal');
  const th = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 4);
  const nomorA = (await detail(legal, a)).nomor_registrasi;
  assert.match(nomorA, new RegExp(`^TEN/PKS/${th}/\\d{4}$`));
  const b = await draft({ jenis_dokumen: 'NDA' });
  await T(legal, b, 'review_legal');
  const nomorB = (await detail(legal, b)).nomor_registrasi;
  assert.equal(Number(nomorB.split('/')[3]), Number(nomorA.split('/')[3]) + 1);
  const cari = (await legal('GET', `/kontrak?q=${encodeURIComponent(nomorB)}`)).data;
  assert.ok(cari.data.some((k) => k.nomor_registrasi === nomorB), 'pencarian menemukan nomor registrasi');
  // kembali ke draft lalu diajukan lagi: nomor tetap
  await T(legal2, a, 'draft'); await T(legal, a, 'review_legal');
  assert.equal((await detail(legal, a)).nomor_registrasi, nomorA);
});

test('nomor registrasi aman bersamaan: 12 pengajuan paralel mendapat nomor unik dan berurutan', async () => {
  const ids = [];
  for (let i = 0; i < 12; i++) ids.push(await draft({ jenis_dokumen: 'SPK' }));
  const hasil = await Promise.all(ids.map((id) => T(legal, id, 'review_legal')));
  assert.ok(hasil.every((r) => r.status === 200));
  const nomor = (await u.db.q('SELECT nomor_registrasi FROM kontrak WHERE id = ANY($1)', [ids])).map((r) => r.nomor_registrasi);
  assert.equal(new Set(nomor).size, 12);
  const urut = nomor.map((n) => Number(n.split('/')[3])).sort((x, y) => x - y);
  assert.equal(urut[11] - urut[0], 11, 'tanpa lubang');
});

test('multi-entitas: nomor terpisah per entitas, entitas terkunci setelah nomor terbit, hanya Legal kelola', async () => {
  assert.equal((await pic('POST', '/entitas', { kode: 'UPT', nama: 'Upitra' })).status, 403);
  assert.equal((await legal('POST', '/entitas', { kode: 'bad code', nama: 'x' })).status, 400);
  const e = await legal('POST', '/entitas', { kode: 'UPT', nama: 'Entitas Uji' });
  assert.equal(e.status, 201);
  assert.equal((await legal('POST', '/entitas', { kode: 'UPT', nama: 'dup' })).status, 409);
  const { data: k } = await legal('POST', '/kontrak', baruBody(AKD, { ruang_lingkup: 'x', entitas_id: e.data.id }));
  await legal('POST', `/kontrak/${k.id}/dokumen`, dok('draft'));
  await T(legal, k.id, 'review_legal');
  assert.match((await detail(legal, k.id)).nomor_registrasi, /^UPT\/MOU\/\d{4}\/0001$/);
  assert.equal((await legal('PATCH', `/kontrak/${k.id}`, { entitas_id: 1 })).status, 409, 'terkunci');
  assert.equal((await legal('POST', '/kontrak', baruBody(AKD, { entitas_id: 9999 }))).status, 400);
  assert.equal((await legal('PATCH', `/entitas/${e.data.id}`, { aktif: false })).status, 200);
  assert.equal((await legal('POST', '/kontrak', baruBody(AKD, { entitas_id: e.data.id }))).status, 400, 'entitas nonaktif tak bisa dipilih');
  assert.ok(!(await legal('GET', '/master')).data.entitas.some((x) => x.kode === 'UPT'));
});

test('due diligence: gerbang di Review Legal, riwayat hanya-tambah, kedaluwarsa dan gagal memblokir', async () => {
  await setel('wajib_due_diligence', '1');
  try {
    const id = await draft({ counterparty_nama: 'Mitra Uji DD' });
    await T(legal, id, 'review_legal');
    const r0 = await T(legal2, id, 'menunggu_ttd');
    assert.equal(r0.status, 409); assert.match(r0.data.pesan, /kyc \(belum\), sanksi \(belum\)/);
    const cp = (await u.db.satu("SELECT id FROM counterparty WHERE nama = 'Mitra Uji DD'")).id;
    for (const k of [pic, fin, dir]) assert.equal((await k('POST', `/counterparty/${cp}/due-diligence`, {})).status, 403);
    const dd = (jenis, hasil, extra = {}) => legal('POST', `/counterparty/${cp}/due-diligence`, { jenis, hasil, tanggal: tambahHari(H, -1), berlaku_sampai: tambahHari(H, 200), ...extra });
    assert.equal((await dd('kyc', 'gagal')).status, 400, 'catatan wajib bila bukan lolos');
    assert.equal((await dd('xxx', 'lolos')).status, 400);
    assert.equal((await dd('kyc', 'lolos', { tanggal: tambahHari(H, 3), berlaku_sampai: tambahHari(H, 90) })).status, 400, 'tanggal masa depan');
    assert.equal((await dd('kyc', 'lolos', { berlaku_sampai: tambahHari(H, -1) })).status, 400);
    assert.equal((await dd('kyc', 'lolos')).status, 201);
    assert.equal((await T(legal2, id, 'menunggu_ttd')).status, 409, 'sanksi masih belum');
    assert.equal((await dd('sanksi', 'lolos')).status, 201);
    // PEP gagal (bukan jenis wajib) tetap memblokir
    assert.equal((await dd('pep', 'gagal', { catatan: 'Pejabat terkait ditemukan' })).status, 201);
    assert.equal((await T(legal2, id, 'menunggu_ttd')).status, 409);
    assert.equal((await dd('pep', 'lolos', { catatan: 'Sudah dikonfirmasi bersih' })).status, 201, 'catatan terbaru menggantikan');
    // detail kontrak menampilkan ringkasan untuk Legal/Finance/Direksi, tidak untuk PIC
    assert.equal((await detail(legal, id)).counterparty_dd.lengkap, true);
    assert.equal((await detail(pic, id)).counterparty_dd, null);
    // kedaluwarsa
    await u.db.jalankan('ALTER TABLE due_diligence DISABLE TRIGGER ro_due_diligence');
    await u.db.jalankan("UPDATE due_diligence SET tanggal = current_date - 400, berlaku_sampai = current_date - 5 WHERE counterparty_id = $1 AND jenis = 'kyc'", [cp]);
    await u.db.jalankan('ALTER TABLE due_diligence ENABLE TRIGGER ro_due_diligence');
    const exp = await T(legal2, id, 'menunggu_ttd');
    assert.equal(exp.status, 409); assert.match(exp.data.pesan, /kyc \(kedaluwarsa\)/);
    await dd('kyc', 'lolos');
    assert.equal((await T(legal2, id, 'menunggu_ttd', { tanpa_konflik: true })).status, 200);
    await assert.rejects(() => u.db.jalankan("UPDATE due_diligence SET catatan = 'x'"), /hanya boleh ditambah/);
    assert.equal((await u.db.satu("SELECT count(*)::int AS n FROM audit_log WHERE aksi = 'due_diligence_dicatat'")).n >= 5, true);
  } finally { await setel('wajib_due_diligence', '0'); }
});

test('profil counterparty: validasi, hanya Legal, data pribadi dan NPWP tidak masuk audit log', async () => {
  await draft({ counterparty_nama: 'Mitra Profil' });
  const cp = (await u.db.satu("SELECT id FROM counterparty WHERE nama = 'Mitra Profil'")).id;
  assert.equal((await pic('PATCH', `/counterparty/${cp}`, { jenis: 'vendor' })).status, 403);
  assert.equal((await legal('PATCH', `/counterparty/${cp}`, { jenis: 'alien' })).status, 400);
  assert.equal((await legal('PATCH', `/counterparty/${cp}`, { npwp: '123' })).status, 400);
  assert.equal((await legal('PATCH', `/counterparty/${cp}`, { kontak_email: 'bukan-email' })).status, 400);
  assert.equal((await legal('PATCH', `/counterparty/${cp}`, { jenis: 'vendor', npwp: '99.999.999.9-999.999', kontak_nama: 'Budi Fiktif', kontak_email: 'budi@mitra.example' })).status, 200);
  const d = (await legal('GET', `/counterparty/${cp}`)).data;
  assert.equal(d.jenis, 'vendor'); assert.equal(d.kontak_nama, 'Budi Fiktif');
  const log = (await u.db.q("SELECT ringkasan FROM audit_log WHERE aksi = 'counterparty_diubah'")).map((r) => r.ringkasan).join('|');
  assert.ok(!/99\.999|Budi|mitra\.example/.test(log));
  assert.equal((await pic('GET', '/counterparty')).status, 403);
});

test('penandatanganan: lengkap sebelum aktif; e-meterai, TTE, dan arsip asli divalidasi; riwayat snapshot', async () => {
  await setel('wajib_data_penandatanganan', '1');
  try {
    const id = await draft();
    await T(legal, id, 'review_legal'); await T(legal2, id, 'menunggu_ttd');
    await legal('PATCH', `/kontrak/${id}`, lengkap({ tanggal_ttd: undefined }));
    await legal('POST', `/kontrak/${id}/dokumen`, dok('final_ttd'));
    const awal = await T(legal, id, 'aktif');
    assert.equal(awal.status, 409); assert.match(awal.data.pesan, /tanggal_ttd|penandatanganan/);
    const dasar = { metode: 'basah', penandatangan_internal: 'Direktur Uji', jabatan_internal: 'Direktur', dasar_kewenangan: 'SK Direksi Fiktif 01/2026', penandatangan_mitra: 'Kepala Mitra', tanggal_ttd: tambahHari(H, -2), lokasi_arsip_asli: 'Lemari Legal A-3' };
    const simpan = (b) => legal('PUT', `/kontrak/${id}/penandatanganan`, b);
    for (const k of [pic, fin, dir]) assert.equal((await k('PUT', `/kontrak/${id}/penandatanganan`, dasar)).status, 403);
    assert.equal((await simpan({ ...dasar, penandatangan_internal: '' })).status, 400);
    assert.equal((await simpan({ ...dasar, metode: 'tte_tersertifikasi' })).status, 400, 'TTE tersertifikasi wajib penyedia dan ID transaksi');
    assert.equal((await simpan({ ...dasar, emeterai: 'sudah' })).status, 400, 'nomor e-meterai wajib');
    assert.equal((await simpan({ ...dasar, tanggal_ttd: tambahHari(H, 2) })).status, 400, 'tidak di masa depan');
    assert.equal((await simpan({ ...dasar, tanggal_distribusi: tambahHari(H, -5) })).status, 400, 'distribusi sebelum TTD');
    assert.equal((await simpan({ ...dasar, emeterai: 'perlu' })).status, 200);
    const meterai = await T(legal, id, 'aktif');
    assert.equal(meterai.status, 409); assert.match(meterai.data.pesan, /e-meterai/i);
    assert.equal((await simpan({ ...dasar, emeterai: 'sudah', emeterai_nomor: 'MET-FIKTIF-001', lokasi_arsip_asli: null })).status, 200);
    const arsip = await T(legal, id, 'aktif');
    assert.equal(arsip.status, 409); assert.match(arsip.data.pesan, /arsip asli/);
    assert.equal((await simpan({ ...dasar, emeterai: 'sudah', emeterai_nomor: 'MET-FIKTIF-001', tanggal_distribusi: tambahHari(H, -1) })).status, 200);
    assert.equal((await T(legal, id, 'aktif')).status, 200);
    const d = await detail(legal, id);
    assert.equal(d.penandatanganan.emeterai_nomor, 'MET-FIKTIF-001');
    assert.equal(d.tanggal_ttd, tambahHari(H, -2), 'tanggal TTD kontrak ikut satu sumber');
    assert.equal((await detail(fin, id)).penandatanganan !== undefined, true);
    assert.equal((await u.db.satu('SELECT count(*)::int AS n FROM penandatanganan_riwayat WHERE kontrak_id = $1', [id])).n, 3);
    await assert.rejects(() => u.db.jalankan("DELETE FROM penandatanganan_riwayat"), /hanya boleh ditambah/);
    const log = (await u.db.q("SELECT ringkasan FROM audit_log WHERE aksi = 'penandatanganan_dicatat'")).map((r) => r.ringkasan).join('|');
    assert.ok(!/Direktur Uji|MET-FIKTIF|Kepala Mitra/.test(log), 'nama dan nomor tidak masuk log');
  } finally { await setel('wajib_data_penandatanganan', '0'); }
});

test('berkas: unggah terenkripsi, sidik SHA-256, unduh, banding versi, tolak jenis berbahaya', async () => {
  const id = await draft();
  const b64 = (s) => Buffer.from(s).toString('base64');
  const kirim = (k, nama, isi, kategori = 'draft') => k('POST', `/kontrak/${id}/berkas`, { kategori, nama, isi_base64: Buffer.isBuffer(isi) ? isi.toString('base64') : b64(isi) });
  const v1 = await kirim(legal, 'naskah.txt', 'pasal 1\npasal 2\npasal 3');
  assert.equal(v1.status, 201); assert.equal(v1.data.sha256.length, 64); assert.equal(v1.data.status_pindai, 'tidak_dipindai');
  const v2 = await kirim(legal, 'naskah.txt', 'pasal 1\npasal 2 diubah\npasal 3');
  const unduh = await legal('GET', `/dokumen/${v1.data.id}/unduh`);
  assert.equal(unduh.status, 200);
  const mentah = (await u.db.satu('SELECT isi FROM dokumen_berkas WHERE dokumen_id = $1', [v1.data.id])).isi;
  assert.ok(!mentah.includes('pasal 1'), 'isi tersimpan terenkripsi');
  const bd = await legal('GET', `/dokumen/${v1.data.id}/banding/${v2.data.id}`);
  assert.equal(bd.status, 200);
  assert.deepEqual(bd.data.baris.filter((b) => b.t !== 'sama').map((b) => `${b.t}:${b.baris}`), ['hapus:pasal 2', 'tambah:pasal 2 diubah']);
  // tolak: ekstensi tidak cocok, makro, PDF aktif, biner tak dikenal, terlalu besar, bukan base64
  assert.equal((await kirim(legal, 'x.pdf', 'bukan pdf')).status, 400);
  assert.equal((await kirim(legal, 'x.docx', Buffer.from('PK\x03\x04[Content_Types].xml vbaProject.bin', 'latin1'))).status, 400);
  assert.equal((await kirim(legal, 'x.pdf', '%PDF-1.4 /JavaScript')).status, 400);
  assert.equal((await kirim(legal, 'x.exe', Buffer.from('MZ\x90\0'))).status, 400);
  assert.equal((await kirim(legal, 'x.txt', Buffer.alloc(3 * 1024 * 1024 + 1, 97))).status, 413);
  assert.equal((await legal('POST', `/kontrak/${id}/berkas`, { kategori: 'draft', nama: 'a.txt', isi_base64: '***' })).status, 400);
  // peran tanpa hak unggah; integritas rusak ditolak
  assert.equal((await fin('POST', `/kontrak/${id}/berkas`, { kategori: 'draft', nama: 'a.txt', isi_base64: b64('x') })).status, 403);
  await u.db.jalankan('UPDATE dokumen SET sha256 = $1 WHERE id = $2', ['0'.repeat(64), v2.data.id]);
  assert.equal((await legal('GET', `/dokumen/${v2.data.id}/unduh`)).status, 500);
});

test('klausul, skor risiko, legal hold, dan PDP', async () => {
  const id = await draft({ nilai_kontrak: 20_000_000_000, perpanjangan_otomatis: true });
  const c = await legal('POST', '/klausul', { kode: 'tt-1', judul: 'Tanggung jawab', teks_standar: 'Teks standar fiktif.', wajib: true, bobot: 8 });
  assert.equal(c.status, 201);
  assert.equal((await legal('POST', '/klausul', { kode: 'TT-1', judul: 'x', teks_standar: 'y' })).status, 409);
  assert.equal((await pic('POST', '/klausul', { kode: 'X', judul: 'x', teks_standar: 'y' })).status, 403);
  const awal = (await detail(legal, id)).skor_risiko;
  assert.ok(awal.faktor.some((f) => /TT-1/.test(f.nama)), 'klausul wajib belum dinilai dihitung');
  assert.equal(awal.saran, 'tinggi');
  const p = (b) => legal('PUT', `/kontrak/${id}/klausul/${c.data.id}`, b);
  assert.equal((await p({ status: 'deviasi' })).status, 400, 'deviasi wajib alasan');
  assert.equal((await p({ status: 'standar' })).status, 200);
  assert.ok(!(await detail(legal, id)).skor_risiko.faktor.some((f) => /TT-1/.test(f.nama)));
  assert.equal((await detail(pic, id)).skor_risiko, null, 'PIC tidak melihat skor');
  // legal hold menahan pengarsipan
  assert.equal((await legal('PUT', `/kontrak/${id}/kepatuhan`, { legal_hold: true })).status, 400, 'alasan wajib');
  assert.equal((await legal('PUT', `/kontrak/${id}/kepatuhan`, { legal_hold: true, legal_hold_alasan: 'sengketa fiktif', klasifikasi: 'rahasia', mengandung_data_pribadi: true })).status, 200);
  assert.equal((await T(legal, id, 'arsip')).status, 409);
  assert.equal((await pic('PUT', `/kontrak/${id}/kepatuhan`, { legal_hold: false })).status, 403);
  // PDP
  const rp = await legal('POST', '/pdp/permintaan', { jenis: 'akses', pemohon: 'Subjek Fiktif', diterima: '2026-01-01' });
  assert.equal(rp.status, 201); assert.equal(String(rp.data.batas).slice(0, 10), '2026-01-15');
  assert.equal((await legal('POST', '/pdp/insiden', { ringkasan: 'Uji insiden fiktif' })).status, 201);
  const ins = (await legal('GET', '/pdp')).data.insiden[0];
  assert.equal(new Date(ins.batas_pemberitahuan) - new Date(ins.diketahui), 72 * 3600_000);
  assert.equal((await legal('POST', '/pdp/ropa', { kegiatan: 'Kontrak', tujuan: 't', dasar_pemrosesan: 'perjanjian', kategori_data: 'kontak', kategori_subjek: 'mitra', retensi_tahun: 10, pemilik: 'Legal' })).status, 201);
  assert.equal((await fin('GET', '/pdp')).status, 403);
  assert.equal((await dir('GET', '/pdp')).data.permintaan[0].pemohon, '(disembunyikan)', 'pemohon disembunyikan dari peran baca');
  assert.equal((await legal('GET', '/pdp')).data.permintaan[0].pemohon, 'Subjek Fiktif');
  assert.equal((await dir('GET', '/pdp/retensi')).status, 200);
  const log = (await u.db.q("SELECT ringkasan FROM audit_log WHERE aksi IN ('hak_subjek_dicatat','insiden_dicatat')")).map((r) => r.ringkasan).join('|');
  assert.ok(!/Subjek Fiktif|insiden fiktif/.test(log), 'data pribadi tidak masuk log');
});

test('kebijakan due diligence: dibaca Legal, diubah Direksi saja, tervalidasi, dan efektif ke gerbang', async () => {
  const awal = (await legal('GET', '/due-diligence/kebijakan')).data;
  assert.equal(typeof awal.wajib, 'boolean'); assert.ok(awal.jenis_tersedia.includes('kyc'));
  assert.equal((await legal('PATCH', '/due-diligence/kebijakan', { wajib: false })).status, 403, 'Legal tidak boleh mematikan gerbangnya sendiri');
  assert.equal((await pic('GET', '/due-diligence/kebijakan')).status, 403);
  assert.equal((await dir('PATCH', '/due-diligence/kebijakan', { jenis_wajib: ['ngawur'] })).status, 400);
  assert.equal((await dir('PATCH', '/due-diligence/kebijakan', { wajib: true, jenis_wajib: [] })).status, 400, 'wajib tanpa jenis ditolak');
  try {
    assert.equal((await dir('PATCH', '/due-diligence/kebijakan', { wajib: true, jenis_wajib: ['pep', 'kyc'] })).status, 200);
    assert.deepEqual((await legal('GET', '/due-diligence/kebijakan')).data.jenis_wajib, ['kyc', 'pep']);
    const id = await draft({ counterparty_nama: 'Mitra Uji Kebijakan' });
    await T(legal, id, 'review_legal');
    const tahan = await T(legal2, id, 'menunggu_ttd');
    assert.equal(tahan.status, 409, 'gerbang aktif: KYC dan PEP belum lolos');
    assert.match(tahan.data.pesan, /kyc \(belum\), pep \(belum\)/);
    assert.equal((await dir('PATCH', '/due-diligence/kebijakan', { wajib: false })).status, 200);
    assert.equal((await T(legal2, id, 'menunggu_ttd')).status, 200, 'gerbang mati: lolos');
    const log = (await u.db.q("SELECT ringkasan FROM audit_log WHERE aksi = 'kebijakan_dd_diubah' ORDER BY id")).map((r) => r.ringkasan);
    assert.ok(log.length >= 2 && /wajib 0->1/.test(log[0]), 'perubahan tercatat dengan nilai lama dan baru');
  } finally { await setel('wajib_due_diligence', '0'); }
});
