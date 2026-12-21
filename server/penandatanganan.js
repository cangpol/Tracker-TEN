// Pencatatan penandatanganan: pihak, dasar kewenangan, metode (basah / TTE), e-meterai, distribusi, lokasi arsip asli.
// Integrasi API penyedia TTE (PSrE) belum ada: yang dicatat adalah bukti transaksi dan serial sertifikat dari penyedia.
import { tolak, tanggalSah } from './umum.js';
import { hariIni, selisihHari } from './logika.js';

const METODE = ['basah', 'tte_tersertifikasi', 'tte_tidak_tersertifikasi'];
const METEREI = ['tidak_perlu', 'perlu', 'sudah'];
const STATUS_BOLEH = ['menunggu_ttd', 'aktif', 'negosiasi_perpanjangan'];

/** Pesan galat bila data penandatanganan belum cukup untuk mengaktifkan kontrak, atau null. */
export async function cekPenandatanganan(q, k) {
  if ((await q.satu("SELECT nilai FROM pengaturan WHERE kunci = 'wajib_data_penandatanganan'"))?.nilai !== '1') return null;
  const p = await q.satu('SELECT * FROM penandatanganan WHERE kontrak_id = $1', [k.id]);
  if (!p) return 'Catat data penandatanganan dulu (penandatangan, dasar kewenangan, metode, tanggal).';
  if (p.emeterai === 'perlu') return 'E-meterai ditandai perlu tetapi belum dibubuhkan. Catat nomornya atau ubah menjadi tidak perlu.';
  if (p.metode === 'basah' && !p.lokasi_arsip_asli) return 'Dokumen basah wajib mencatat lokasi penyimpanan arsip asli.';
  return null;
}

const teks = (b, f, { wajib = false, maks = 300 } = {}) => {
  const v = b[f] === undefined || b[f] === null ? '' : String(b[f]).trim();
  if (wajib && !v) tolak(`Kolom ${f} wajib diisi.`);
  if (v.length > maks) tolak(`Kolom ${f} terlalu panjang (maks ${maks}).`);
  return v || null;
};

export function pasangPenandatanganan(api, { db, catat, izin, ambilKontrak }) {
  api.put('/kontrak/:id/penandatanganan', izin('catat_penandatanganan'), async (req, res, next) => {
    try {
      const u = req.pengguna;
      const k = await ambilKontrak(req.params.id, u);
      if (!STATUS_BOLEH.includes(k.status)) tolak('Data penandatanganan dicatat saat kontrak Menunggu TTD atau sesudahnya.', 409, 'transisi_tidak_sah');
      const b = req.body ?? {};
      if (!METODE.includes(b.metode)) tolak('Metode tanda tangan tidak valid.');
      if (!METEREI.includes(b.emeterai ?? 'tidak_perlu')) tolak('Status e-meterai tidak valid.');
      if (!tanggalSah(b.tanggal_ttd)) tolak('Tanggal tanda tangan harus berformat YYYY-MM-DD.');
      if (selisihHari(b.tanggal_ttd, hariIni()) > 0) tolak('Tanggal tanda tangan tidak boleh di masa depan.');
      if (b.tanggal_distribusi && (!tanggalSah(b.tanggal_distribusi) || selisihHari(b.tanggal_distribusi, b.tanggal_ttd) < 0)) tolak('Tanggal distribusi harus valid dan tidak sebelum tanggal tanda tangan.');
      const d = {
        metode: b.metode, penandatangan_internal: teks(b, 'penandatangan_internal', { wajib: true, maks: 150 }), jabatan_internal: teks(b, 'jabatan_internal', { wajib: true, maks: 150 }),
        dasar_kewenangan: teks(b, 'dasar_kewenangan', { wajib: true, maks: 500 }), penandatangan_mitra: teks(b, 'penandatangan_mitra', { wajib: true, maks: 150 }), jabatan_mitra: teks(b, 'jabatan_mitra', { maks: 150 }),
        penyedia_tte: teks(b, 'penyedia_tte', { maks: 100 }), id_transaksi_tte: teks(b, 'id_transaksi_tte', { maks: 200 }), serial_sertifikat: teks(b, 'serial_sertifikat', { maks: 200 }),
        tanggal_ttd: b.tanggal_ttd, emeterai: b.emeterai ?? 'tidak_perlu', emeterai_nomor: teks(b, 'emeterai_nomor', { maks: 100 }),
        lokasi_arsip_asli: teks(b, 'lokasi_arsip_asli', { maks: 300 }), tanggal_distribusi: b.tanggal_distribusi || null,
      };
      if (d.metode === 'tte_tersertifikasi' && (!d.penyedia_tte || !d.id_transaksi_tte)) tolak('TTE tersertifikasi wajib mencatat penyedia dan ID transaksi dari penyedia.');
      if (d.emeterai === 'sudah' && !d.emeterai_nomor) tolak('Nomor e-meterai wajib bila statusnya sudah dibubuhkan.');
      await db.tx(async (t) => {
        await t.jalankan(`INSERT INTO penandatanganan (kontrak_id, metode, penandatangan_internal, jabatan_internal, dasar_kewenangan, penandatangan_mitra, jabatan_mitra, penyedia_tte, id_transaksi_tte,
          serial_sertifikat, tanggal_ttd, emeterai, emeterai_nomor, lokasi_arsip_asli, tanggal_distribusi, dicatat_oleh)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
          ON CONFLICT (kontrak_id) DO UPDATE SET metode=EXCLUDED.metode, penandatangan_internal=EXCLUDED.penandatangan_internal, jabatan_internal=EXCLUDED.jabatan_internal, dasar_kewenangan=EXCLUDED.dasar_kewenangan,
          penandatangan_mitra=EXCLUDED.penandatangan_mitra, jabatan_mitra=EXCLUDED.jabatan_mitra, penyedia_tte=EXCLUDED.penyedia_tte, id_transaksi_tte=EXCLUDED.id_transaksi_tte, serial_sertifikat=EXCLUDED.serial_sertifikat,
          tanggal_ttd=EXCLUDED.tanggal_ttd, emeterai=EXCLUDED.emeterai, emeterai_nomor=EXCLUDED.emeterai_nomor, lokasi_arsip_asli=EXCLUDED.lokasi_arsip_asli, tanggal_distribusi=EXCLUDED.tanggal_distribusi,
          dicatat_oleh=EXCLUDED.dicatat_oleh, diubah_pada=now()`,
        [k.id, d.metode, d.penandatangan_internal, d.jabatan_internal, d.dasar_kewenangan, d.penandatangan_mitra, d.jabatan_mitra, d.penyedia_tte, d.id_transaksi_tte, d.serial_sertifikat,
          d.tanggal_ttd, d.emeterai, d.emeterai_nomor, d.lokasi_arsip_asli, d.tanggal_distribusi, u.id]);
        await t.jalankan('INSERT INTO penandatanganan_riwayat (kontrak_id, isi, dicatat_oleh) VALUES ($1,$2,$3)', [k.id, JSON.stringify(d), u.id]);
        await t.jalankan('UPDATE kontrak SET tanggal_ttd = $1, diubah_pada = now() WHERE id = $2', [d.tanggal_ttd, k.id]); // satu sumber tanggal TTD
        await catat(req, 'penandatanganan_dicatat', 'kontrak', k.id, `${d.metode}; emeterai ${d.emeterai}`, t); // tanpa nama dan nomor di log
      });
      res.json(await db.satu('SELECT * FROM penandatanganan WHERE kontrak_id = $1', [k.id]));
    } catch (e) { next(e); }
  });
}
