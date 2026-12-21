// Perpanjangan berjenjang: tahap menurut nilai/risiko, SoD, adendum wajib, kontrak berubah. PostgreSQL asli.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mulai, H, tambahHari, baruBody, lengkap, dok } from './uji-bantu.js';

let u; let AKD; let legal; let legal2; let fin; let dir; let dir2; let pic;

before(async () => {
  u = await mulai();
  AKD = await u.divisiId('AKD');
  for (const [e, p, d] of [['legal', 'legal'], ['legal2', 'legal'], ['fin', 'finance'], ['dir', 'direksi'], ['dir2', 'direksi'], ['pic', 'pic', 'AKD']]) await u.buatPengguna(`${e}@uji.test`, p, d ?? null);
  [legal, legal2, fin, dir, dir2, pic] = await Promise.all(['legal', 'legal2', 'fin', 'dir', 'dir2', 'pic'].map((n) => u.masuk(`${n}@uji.test`)));
});
after(() => u.selesai());

const T = (k, id, ke) => k('POST', `/kontrak/${id}/transisi`, { ke });
/** Kontrak aktif lewat jalur resmi; `extra` mengatur nilai/risiko (menentukan tahap). Finance/Direksi menyetujui tahap kontraknya. */
async function aktif(extra = {}) {
  const { data: k } = await legal('POST', '/kontrak', baruBody(AKD, { ruang_lingkup: 'x', ...extra }));
  await legal('POST', `/kontrak/${k.id}/dokumen`, dok('draft'));
  await T(legal, k.id, 'review_legal');
  const MAJU = ['review_finance', 'persetujuan_direksi', 'menunggu_ttd'];
  const pelaku = { review_legal: legal2, review_finance: fin, persetujuan_direksi: dir };
  for (let st = 'review_legal'; pelaku[st];) {
    const d = (await pelaku[st]('GET', `/kontrak/${k.id}`)).data; // tampilan si pelaku sendiri: hanya transisi yang boleh ia lakukan
    const ke = d.transisi_tersedia.find((x) => MAJU.includes(x));
    assert.equal((await T(pelaku[st], k.id, ke)).status, 200);
    st = ke;
  }
  await legal('PATCH', `/kontrak/${k.id}`, lengkap());
  await legal('POST', `/kontrak/${k.id}/dokumen`, dok('final_ttd'));
  assert.equal((await T(legal, k.id, 'aktif')).status, 200);
  return k.id;
}
const ajukan = (id, hari = 400, k = legal) => k('POST', `/kontrak/${id}/perpanjangan`, { tanggal_berakhir_baru: tambahHari(H, hari), catatan: 'uji' });
const putus = (usulanId, keputusan, k, catatan) => k('POST', `/usulan-perpanjangan/${usulanId}/keputusan`, { keputusan, catatan });

test('bernilai dan risiko tinggi: Finance lalu Direksi; tanggal baru berlaku hanya setelah semua setuju', async () => {
  const id = await aktif({ nilai_kontrak: 1000, tingkat_risiko: 'tinggi' });
  const lama = (await legal('GET', `/kontrak/${id}`)).data;
  assert.equal((await ajukan(id)).status, 409, 'tanpa adendum');
  await legal('POST', `/kontrak/${id}/dokumen`, dok('adendum'));
  const a = await ajukan(id);
  assert.equal(a.status, 202); assert.deepEqual(a.data.tahap, ['finance', 'direksi']);
  assert.equal((await ajukan(id, 450)).status, 409, 'satu usulan menunggu per kontrak');
  assert.equal((await legal('GET', `/kontrak/${id}`)).data.tanggal_berakhir, lama.tanggal_berakhir, 'belum berubah');

  const u1 = a.data.usulan_id;
  assert.equal((await putus(u1, 'setuju', legal2)).status, 403, 'Legal bukan penyetuju tahap Finance');
  assert.equal((await putus(u1, 'setuju', dir)).status, 403, 'tahap Direksi belum giliran');
  assert.equal((await putus(u1, 'tolak', fin)).status, 400, 'penolakan wajib alasan');
  assert.equal((await putus(u1, 'setuju', fin)).status, 200);
  assert.equal((await putus(u1, 'setuju', fin)).status, 403, 'Finance tak boleh dua kali / bukan tahapnya lagi');
  assert.equal((await legal('GET', `/kontrak/${id}`)).data.tanggal_berakhir, lama.tanggal_berakhir);
  assert.equal((await putus(u1, 'setuju', dir)).status, 200);
  const d = (await legal('GET', `/kontrak/${id}`)).data;
  assert.equal(d.tanggal_berakhir, tambahHari(H, 400)); assert.equal(d.siklus_perpanjangan, 1);
  assert.equal(d.perpanjangan[0].tanggal_berakhir_lama, lama.tanggal_berakhir, 'riwayat lama tersimpan');
  assert.equal(d.usulan_perpanjangan[0].status, 'disetujui');
  assert.equal(d.usulan_perpanjangan[0].persetujuan.length, 2);
  assert.equal((await putus(u1, 'setuju', dir2)).status, 409, 'sudah diputuskan');
  await assert.rejects(() => u.db.jalankan('UPDATE persetujuan_perpanjangan SET catatan = $1', ['x']), /hanya boleh ditambah/);
});

test('hanya bernilai: Finance saja; ditolak = tanggal tetap dan alasan tercatat', async () => {
  const id = await aktif({ nilai_kontrak: 500 });
  await legal('POST', `/kontrak/${id}/dokumen`, dok('adendum'));
  const a = await ajukan(id);
  assert.deepEqual(a.data.tahap, ['finance']);
  assert.equal((await putus(a.data.usulan_id, 'tolak', fin, 'Harga belum sesuai')).status, 200);
  const d = (await legal('GET', `/kontrak/${id}`)).data;
  assert.equal(d.siklus_perpanjangan, 0);
  assert.equal(d.usulan_perpanjangan[0].status, 'ditolak');
  assert.equal(d.usulan_perpanjangan[0].persetujuan[0].catatan, 'Harga belum sesuai');
  // Setelah ditolak boleh mengajukan lagi (usulan baru).
  assert.equal((await ajukan(id, 380)).status, 202);
});

test('tanpa nilai dan risiko tidak tinggi: langsung berlaku, wajib adendum; adendum lama tidak dipakai ulang', async () => {
  const id = await aktif();
  assert.equal((await ajukan(id)).status, 409);
  await legal('POST', `/kontrak/${id}/dokumen`, dok('adendum'));
  const r = await ajukan(id);
  assert.equal(r.status, 200); assert.equal(r.data.siklus_perpanjangan, 1);
  assert.equal((await ajukan(id, 800)).status, 409, 'adendum harus yang baru setelah perpanjangan sebelumnya');
});

test('pengaju tidak boleh menyetujui dan bukan peran lain; tarik usulan; PIC dan non-pengaju ditolak', async () => {
  const id = await aktif({ tingkat_risiko: 'tinggi' });
  await legal('POST', `/kontrak/${id}/dokumen`, dok('adendum'));
  assert.equal((await ajukan(id, 400, pic)).status, 403, 'PIC tidak berwenang mengajukan');
  const a = await ajukan(id);
  assert.deepEqual(a.data.tahap, ['direksi']);
  const vDir = (await dir('GET', `/kontrak/${id}`)).data.usulan_perpanjangan[0];
  assert.equal(vDir.bisa_putuskan, true);
  assert.equal((await pic('GET', `/kontrak/${id}`)).data.usulan_perpanjangan[0].bisa_putuskan, false);
  assert.equal((await pic('POST', `/usulan-perpanjangan/${a.data.usulan_id}/tarik`)).status, 403);
  assert.equal((await legal2('POST', `/usulan-perpanjangan/${a.data.usulan_id}/tarik`)).status, 200);
  assert.equal((await putus(a.data.usulan_id, 'setuju', dir)).status, 409, 'usulan ditarik tidak bisa diputuskan');
  assert.equal((await legal('GET', `/kontrak/${id}`)).data.siklus_perpanjangan, 0);
});

test('kontrak berubah sejak diajukan: usulan basi dibatalkan', async () => {
  const id = await aktif({ tingkat_risiko: 'tinggi' });
  await legal('POST', `/kontrak/${id}/dokumen`, dok('adendum'));
  const a = await ajukan(id);
  await u.db.jalankan('UPDATE kontrak SET tanggal_berakhir = $1 WHERE id = $2', [tambahHari(H, 200), id]);
  const r = await putus(a.data.usulan_id, 'setuju', dir);
  assert.equal(r.status, 409);
  const d = (await legal('GET', `/kontrak/${id}`)).data;
  assert.equal(d.usulan_perpanjangan[0].status, 'dibatalkan'); assert.equal(d.siklus_perpanjangan, 0);
});

test('Finance dan Direksi dapat notifikasi saat gilirannya', async () => {
  const id = await aktif({ nilai_kontrak: 10 });
  await legal('POST', `/kontrak/${id}/dokumen`, dok('adendum'));
  const a = await ajukan(id);
  const n = (await fin('GET', '/notifikasi')).data.data.filter((x) => x.kontrak_id === id && /perpanjangan/.test(x.pesan));
  assert.equal(n.length, 1);
  assert.ok(!/\d{3,}/.test(n[0].pesan), 'tanpa nilai di pesan');
  assert.equal(a.status, 202);
});
