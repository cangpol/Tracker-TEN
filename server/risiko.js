// Skor risiko terstruktur (saran, bukan pengganti penilaian Legal): tiap faktor punya poin dan alasan tertulis.
import { selisihHari } from './logika.js';

/** @returns {{skor:number, saran:'rendah'|'sedang'|'tinggi', faktor:{nama:string, poin:number}[]}} */
export function hitungSkor(k, { deviasi = [], dd = null } = {}) {
  const f = [];
  const tambah = (nama, poin) => poin > 0 && f.push({ nama, poin });
  const nilai = Number(k.nilai_kontrak) || 0;
  tambah('Nilai kontrak ≥ Rp1 miliar', nilai >= 1e9 ? 15 : 0);
  tambah('Nilai kontrak ≥ Rp10 miliar', nilai >= 1e10 ? 15 : 0);
  const lama = k.tanggal_mulai && k.tanggal_berakhir ? selisihHari(k.tanggal_berakhir, k.tanggal_mulai) : 0;
  tambah('Jangka waktu > 3 tahun', lama > 365 * 3 ? 10 : 0);
  tambah('Perpanjangan otomatis', k.perpanjangan_otomatis ? 10 : 0);
  tambah('Memuat data pribadi', k.mengandung_data_pribadi ? 10 : 0);
  tambah('Jenis kontrak pengeluaran', k.jenis_kontrak === 'pengeluaran' ? 5 : 0);
  for (const d of deviasi) tambah(`Klausul ${d.kode}: ${d.status === 'tidak_ada' ? 'tidak ada' : 'deviasi'}${d.wajib ? ' (wajib)' : ''}`, d.bobot * (d.wajib ? 2 : 1));
  if (dd) {
    tambah('Due diligence counterparty belum lengkap', dd.lengkap === false ? 15 : 0);
    tambah('Due diligence menemukan temuan', dd.butir.some((b) => b.status === 'gagal') ? 25 : 0);
  }
  const skor = f.reduce((a, x) => a + x.poin, 0);
  return { skor, saran: skor >= 60 ? 'tinggi' : skor >= 30 ? 'sedang' : 'rendah', faktor: f };
}
