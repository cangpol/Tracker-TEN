// Penyimpanan baris dokumen (tautan atau berkas unggahan): versi per kategori, audit, dan pembatalan persetujuan bila naskah berubah.
import { batalkanPersetujuan, STATUS_SUDAH_DISETUJUI } from './persetujuan.js';

/** `meta` (opsional) untuk berkas unggahan: { sha256, ukuran, tipe, status_pindai, catatan_versi, isi (Buffer terenkripsi) }. */
export async function simpanDokumen({ db, catat, req, k, kategori, nama, lokasi, meta = null }) {
  const u = req.pengguna;
  return db.tx(async (t) => {
    await t.jalankan('SELECT 1 FROM kontrak WHERE id = $1 FOR UPDATE', [k.id]); // serialkan versi per kontrak
    const v = (await t.satu('SELECT COALESCE(MAX(versi), 0)::int AS v FROM dokumen WHERE kontrak_id = $1 AND kategori = $2', [k.id, kategori])).v + 1;
    const r = await t.satu(`INSERT INTO dokumen (kontrak_id, kategori, nama, lokasi, versi, diunggah_oleh, sumber, sha256, ukuran, tipe, status_pindai, catatan_versi)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id, kategori, nama, versi`,
    [k.id, kategori, nama, lokasi, v, u.id, meta ? 'unggah' : 'tautan', meta?.sha256 ?? null, meta?.ukuran ?? null, meta?.tipe ?? null, meta?.status_pindai ?? null, meta?.catatan_versi ?? null]);
    if (meta) await t.jalankan('INSERT INTO dokumen_berkas (dokumen_id, isi) VALUES ($1,$2)', [r.id, meta.isi]);
    await catat(req, 'dokumen_ditambah', 'dokumen', r.id, `${kategori} v${v}${meta ? ' (unggah)' : ''}`, t);
    // Naskah berubah setelah ada yang menyetujui: persetujuan tahap sebelumnya tidak berlaku lagi.
    const batal = ['draft', 'adendum'].includes(kategori) && STATUS_SUDAH_DISETUJUI.includes(k.status)
      && await batalkanPersetujuan(t, catat, req, k, `dokumen ${kategori} baru diunggah setelah persetujuan`);
    return { ...r, persetujuan_dibatalkan: !!batal };
  });
}
