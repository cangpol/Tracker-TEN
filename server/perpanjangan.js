// Perpanjangan kontrak dengan persetujuan berjenjang (menutup temuan A1: Legal tidak lagi mengubah tanggal berakhir sendirian).
// Tahap menurut aturan routing yang sama dengan persetujuan kontrak: Finance bila bernilai, Direksi bila risiko tinggi atau nilai >= ambang.
// Tanpa tahap (nilai nol, risiko tidak tinggi, di bawah ambang): Legal langsung mencatat, tetap wajib dokumen adendum dan tercatat.
import { perluFinance, perluDireksi, selisihHari } from './logika.js';
import { ambang } from './data.js';
import { tolak, tanggalSah } from './umum.js';
import { penerimaPeran, buatNotifikasi } from './notifikasi.js';
import { stepUp } from './mfa.js';

const PANTAU = ['aktif', 'negosiasi_perpanjangan'];
const LABEL_TAHAP = { finance: 'Finance', direksi: 'Direksi' };

const tahapPerpanjangan = (k, amb) => [...(perluFinance(k, amb) ? ['finance'] : []), ...(perluDireksi(k, amb) ? ['direksi'] : [])];

/** Bidang tambahan untuk satu usulan menurut pengguna: tahap berjalan dan boleh/tidaknya pengguna memutuskan. */
export const lengkapiUsulan = (u, user, usul, setuju) => {
  const tahapSekarang = usul.status === 'menunggu' ? usul.tahap[usul.tahap_selesai] : null;
  const sebelumnya = setuju.filter((s) => s.usulan_id === usul.id).map((s) => s.pemberi_id);
  return {
    ...usul,
    tahap_sekarang: tahapSekarang,
    persetujuan: setuju.filter((s) => s.usulan_id === usul.id),
    bisa_putuskan: !!tahapSekarang && user.peran === tahapSekarang && user.id !== usul.diajukan_oleh && !sebelumnya.includes(user.id),
    bisa_tarik: usul.status === 'menunggu' && ['legal'].includes(user.peran),
  };
};

export function pasangPerpanjangan(api, { db, catat, izin, ambilKontrak, tampil }) {
  const adaAdendumBaru = (q, kontrakId) => q.satu(
    `SELECT 1 FROM dokumen WHERE kontrak_id = $1 AND kategori = 'adendum' AND diarsipkan_pada IS NULL
       AND diunggah_pada > COALESCE((SELECT max(waktu) FROM perpanjangan WHERE kontrak_id = $1), '-infinity'::timestamptz)`, [kontrakId]);
  const wajibAdendum = async (q, kontrakId) => {
    if (!(await adaAdendumBaru(q, kontrakId))) tolak('Unggah dokumen adendum perpanjangan (kategori adendum) terlebih dahulu.', 409, 'syarat_belum_terpenuhi');
  };

  const terapkan = async (t, k, baru, catatan, pelakuId, usulanId) => {
    const siklus = k.siklus_perpanjangan + 1;
    const r = await t.jalankan("UPDATE kontrak SET tanggal_berakhir = $1, siklus_perpanjangan = $2, status = 'aktif', diubah_pada = now() WHERE id = $3 AND siklus_perpanjangan = $4",
      [baru, siklus, k.id, k.siklus_perpanjangan]);
    if (!r.rowCount) tolak('Kontrak baru saja diperpanjang oleh pengguna lain. Muat ulang halaman.', 409, 'konflik');
    await t.jalankan('INSERT INTO perpanjangan (kontrak_id, siklus, tanggal_berakhir_lama, tanggal_berakhir_baru, dicatat_oleh, catatan, usulan_id) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [k.id, siklus, k.tanggal_berakhir, baru, pelakuId, catatan, usulanId]);
    if (k.status !== 'aktif') {
      await t.jalankan("INSERT INTO riwayat_status (kontrak_id, status_lama, status_baru, pelaku_id, catatan) VALUES ($1,$2,'aktif',$3,'Perpanjangan dicatat')", [k.id, k.status, pelakuId]);
    }
  };

  const beritahu = async (t, peran, k, pesan, kecuali) => {
    const orang = (await penerimaPeran(t, peran, k.divisi_id)).filter((x) => x.id !== kecuali).map((x) => x.id);
    await buatNotifikasi(t, orang, { kontrakId: k.id, jenis: 'alur_kerja', pesan });
  };

  // Ajukan perpanjangan (Legal). Tanpa tahap persetujuan langsung berlaku; selain itu menunggu Finance/Direksi.
  api.post('/kontrak/:id/perpanjangan', izin('catat_perpanjangan'), async (req, res, next) => {
    try {
      const u = req.pengguna;
      const k = await ambilKontrak(req.params.id, u);
      if (!PANTAU.includes(k.status)) tolak('Hanya kontrak aktif atau dalam negosiasi yang bisa diperpanjang.', 409, 'transisi_tidak_sah');
      const baru = req.body?.tanggal_berakhir_baru;
      if (!tanggalSah(baru)) tolak('Tanggal berakhir baru harus berformat YYYY-MM-DD.');
      if (selisihHari(baru, k.tanggal_berakhir) <= 0) tolak('Tanggal berakhir baru harus setelah tanggal berakhir lama.');
      const catatan = String(req.body?.catatan ?? '').trim().slice(0, 5000) || null;
      if (await db.satu("SELECT 1 FROM usulan_perpanjangan WHERE kontrak_id = $1 AND status = 'menunggu'", [k.id])) tolak('Sudah ada usulan perpanjangan yang menunggu keputusan.', 409, 'duplikat');
      await wajibAdendum(db, k.id);
      stepUp(req);
      const tahap = tahapPerpanjangan(k, await ambang(db));
      if (!tahap.length) {
        await db.tx(async (t) => {
          await terapkan(t, k, baru, catatan, u.id, null);
          await catat(req, 'perpanjangan', 'kontrak', k.id, `${k.tanggal_berakhir}->${baru}`, t);
        });
        return res.json(await tampil(k.id, u));
      }
      const id = await db.tx(async (t) => {
        const r = await t.satu(`INSERT INTO usulan_perpanjangan (kontrak_id, tanggal_berakhir_baru, tanggal_berakhir_dasar, siklus_dasar, tahap, diajukan_oleh, catatan)
          VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [k.id, baru, k.tanggal_berakhir, k.siklus_perpanjangan, tahap, u.id, catatan]);
        await beritahu(t, tahap[0], k, `Usulan perpanjangan kontrak ${k.judul} menunggu persetujuan Anda (tahap ${LABEL_TAHAP[tahap[0]]}).`, u.id);
        await catat(req, 'perpanjangan_diajukan', 'kontrak', k.id, `${k.tanggal_berakhir}->${baru} [${tahap.join(',')}]`, t);
        return r.id;
      });
      res.status(202).json({ usulan_id: id, menunggu: tahap[0], tahap });
    } catch (e) { next(e); }
  });

  const ambilUsulan = async (id, user, q = db) => {
    const n = Number(id);
    const usul = Number.isInteger(n) ? await q.satu('SELECT * FROM usulan_perpanjangan WHERE id = $1', [n]) : null;
    if (!usul) tolak('Usulan tidak ditemukan.', 404, 'tidak_ditemukan');
    return { usul, k: await ambilKontrak(usul.kontrak_id, user, q) }; // di luar cakupan = 404
  };

  // Putuskan tahap berjalan. Penyetuju harus berperan sesuai tahap, bukan pengaju, dan bukan penyetuju tahap sebelumnya.
  api.post('/usulan-perpanjangan/:id/keputusan', izin('lihat_kontrak'), async (req, res, next) => {
    try {
      const u = req.pengguna;
      const keputusan = String(req.body?.keputusan ?? '');
      if (!['setuju', 'tolak'].includes(keputusan)) tolak('Keputusan harus setuju atau tolak.');
      const catatan = String(req.body?.catatan ?? '').trim().slice(0, 5000);
      if (keputusan === 'tolak' && !catatan) tolak('Alasan penolakan wajib diisi.');
      await ambilUsulan(req.params.id, u); // 404 awal bila tidak terlihat
      stepUp(req);
      await db.tx(async (t) => {
        const usul = await t.satu('SELECT * FROM usulan_perpanjangan WHERE id = $1 FOR UPDATE', [Number(req.params.id)]);
        const k = await ambilKontrak(usul.kontrak_id, u, t);
        if (usul.status !== 'menunggu') tolak('Usulan ini sudah diputuskan.', 409, 'konflik');
        const tahap = usul.tahap[usul.tahap_selesai];
        const sebelumnya = (await t.q('SELECT pemberi_id FROM persetujuan_perpanjangan WHERE usulan_id = $1', [usul.id])).map((x) => x.pemberi_id);
        if (u.peran !== tahap) tolak('Peran Anda tidak berwenang pada tahap ini.', 403, 'dilarang');
        if (u.id === usul.diajukan_oleh) tolak('Penyetuju tidak boleh sama dengan pengaju usulan.', 403, 'dilarang');
        if (sebelumnya.includes(u.id)) tolak('Satu orang tidak boleh memutuskan dua tahap pada usulan yang sama.', 403, 'dilarang');
        // Kontrak berubah sejak diajukan (diperpanjang lewat jalur lain, tanggal berubah): usulan basi dibatalkan.
        if (k.siklus_perpanjangan !== usul.siklus_dasar || k.tanggal_berakhir !== usul.tanggal_berakhir_dasar || !PANTAU.includes(k.status)) {
          await t.jalankan("UPDATE usulan_perpanjangan SET status = 'dibatalkan', selesai_pada = now() WHERE id = $1", [usul.id]);
          await catat(req, 'perpanjangan_basi', 'kontrak', k.id, String(usul.id), t);
          return { basi: true };
        }
        await t.jalankan('INSERT INTO persetujuan_perpanjangan (usulan_id, tahap, pemberi_id, keputusan, catatan) VALUES ($1,$2,$3,$4,$5)', [usul.id, tahap, u.id, keputusan, catatan || null]);
        if (keputusan === 'tolak') {
          await t.jalankan("UPDATE usulan_perpanjangan SET status = 'ditolak', selesai_pada = now() WHERE id = $1", [usul.id]);
          await beritahu(t, 'legal', k, `Usulan perpanjangan kontrak ${k.judul} ditolak: lihat catatan di aplikasi.`, u.id);
        } else if (usul.tahap_selesai + 1 < usul.tahap.length) {
          await t.jalankan('UPDATE usulan_perpanjangan SET tahap_selesai = tahap_selesai + 1 WHERE id = $1', [usul.id]);
          const berikut = usul.tahap[usul.tahap_selesai + 1];
          await beritahu(t, berikut, k, `Usulan perpanjangan kontrak ${k.judul} menunggu persetujuan Anda (tahap ${LABEL_TAHAP[berikut]}).`, u.id);
        } else {
          await wajibAdendum(t, k.id);
          await terapkan(t, k, usul.tanggal_berakhir_baru, usul.catatan, usul.diajukan_oleh, usul.id);
          await t.jalankan("UPDATE usulan_perpanjangan SET status = 'disetujui', tahap_selesai = tahap_selesai + 1, selesai_pada = now() WHERE id = $1", [usul.id]);
          await beritahu(t, 'legal', k, `Perpanjangan kontrak ${k.judul} disetujui dan berlaku.`, u.id);
        }
        await catat(req, 'perpanjangan_diputuskan', 'kontrak', k.id, `${usul.id}:${tahap}:${keputusan}`, t);
        return { basi: false };
      }).then((h) => { if (h.basi) tolak('Kontrak berubah sejak usulan diajukan. Usulan dibatalkan; ajukan ulang.', 409, 'konflik'); });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  api.post('/usulan-perpanjangan/:id/tarik', izin('catat_perpanjangan'), async (req, res, next) => {
    try {
      const u = req.pengguna;
      const { usul, k } = await ambilUsulan(req.params.id, u);
      const r = await db.jalankan("UPDATE usulan_perpanjangan SET status = 'dibatalkan', selesai_pada = now() WHERE id = $1 AND status = 'menunggu'", [usul.id]);
      if (!r.rowCount) tolak('Usulan ini sudah diputuskan.', 409, 'konflik');
      await catat(req, 'perpanjangan_ditarik', 'kontrak', k.id, String(usul.id));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
}
