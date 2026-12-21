// Unggah berkas: validasi jenis dari isi (bukan dari klaim klien), pemindaian malware opsional (clamd), sidik SHA-256,
// enkripsi AES-256-GCM saat disimpan, uji keutuhan saat dibuka, dan pembandingan versi (teks, DOCX).
import express from 'express';
import net from 'node:net';
import { inflateRawSync } from 'node:zlib';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { tolak } from './umum.js';
import { simpanDokumen } from './dokumen.js';

export const MAKS_BERKAS = 3 * 1024 * 1024; // di Vercel badan permintaan dibatasi 4,5 MB; base64 menambah sepertiga
const KATEGORI = ['draft', 'final_ttd', 'adendum', 'laporan', 'bukti_lain'];
const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', png: 'image/png', jpg: 'image/jpeg', txt: 'text/plain' };

// Kunci enkripsi berkas. Produksi: BERKAS_KEY terpisah; mengganti kunci membuat berkas lama tak terbuka (lakukan rotasi terencana).
const kunci = () => {
  const bahan = process.env.BERKAS_KEY || process.env.SESSION_SECRET || (process.env.NODE_ENV === 'production' ? null : 'kunci-berkas-pengembangan');
  if (!bahan) throw new Error('BERKAS_KEY atau SESSION_SECRET wajib diisi di produksi.');
  return createHash('sha256').update(`berkas:${bahan}`).digest();
};
export function sandikanBerkas(buf) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', kunci(), iv);
  const isi = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), isi]);
}
export function bukaBerkas(blob) {
  const d = createDecipheriv('aes-256-gcm', kunci(), blob.subarray(0, 12));
  d.setAuthTag(blob.subarray(12, 28));
  return Buffer.concat([d.update(blob.subarray(28)), d.final()]);
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const ekstensi = (nama) => (nama.toLowerCase().match(/\.([a-z0-9]{1,5})$/) ?? [])[1] ?? '';

/** Jenis berkas dari isinya. Mengembalikan kunci MIME atau melempar galat 400. */
export function deteksiJenis(buf, nama) {
  const ext = ekstensi(nama);
  const awal = (s) => buf.subarray(0, s.length).toString('latin1') === s;
  if (awal('%PDF-')) {
    if (ext !== 'pdf') tolak('Ekstensi berkas tidak cocok dengan isinya (PDF).');
    const kepala = buf.toString('latin1');
    if (/\/(JavaScript|JS|Launch|EmbeddedFile)\b/.test(kepala)) tolak('PDF berisi konten aktif (JavaScript/berkas tertanam) dan ditolak. Cetak ulang ke PDF biasa.');
    return 'pdf';
  }
  if (awal('PK\x03\x04')) {
    if (!['docx', 'xlsx', 'pptx'].includes(ext)) tolak('Hanya DOCX, XLSX, dan PPTX yang diterima untuk berkas Office.');
    const kepala = buf.toString('latin1');
    if (kepala.includes('vbaProject.bin')) tolak('Berkas berisi makro dan ditolak.');
    if (!kepala.includes('[Content_Types].xml')) tolak('Berkas Office tidak valid.');
    return ext;
  }
  if (awal('\x89PNG\r\n\x1a\n')) { if (ext !== 'png') tolak('Ekstensi berkas tidak cocok dengan isinya (PNG).'); return 'png'; }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) { if (!['jpg', 'jpeg'].includes(ext)) tolak('Ekstensi berkas tidak cocok dengan isinya (JPEG).'); return 'jpg'; }
  if (['txt', 'md', 'csv'].includes(ext) && !buf.includes(0)) {
    try { new TextDecoder('utf-8', { fatal: true }).decode(buf); return 'txt'; } catch { /* bukan UTF-8 */ }
  }
  return tolak('Jenis berkas tidak diizinkan. Gunakan PDF, DOCX, XLSX, PPTX, PNG, JPEG, atau teks.');
}

/** Pindai lewat clamd (CLAMD_HOST/CLAMD_PORT). Mengembalikan 'bersih' atau 'tidak_dipindai'; menolak bila terinfeksi atau pemindai bermasalah (gagal tertutup). */
export function pindai(buf) {
  const host = process.env.CLAMD_HOST;
  if (!host) {
    if (process.env.PINDAI_WAJIB === '1') tolak('Pemindai malware belum dikonfigurasi, unggahan dinonaktifkan (PINDAI_WAJIB=1).', 503, 'pemindai_tidak_tersedia');
    return Promise.resolve('tidak_dipindai');
  }
  return new Promise((ok, gagal) => {
    const s = net.createConnection({ host, port: Number(process.env.CLAMD_PORT) || 3310 });
    let hasil = '';
    s.setTimeout(20_000, () => s.destroy(new Error('timeout')));
    s.on('error', () => gagal(Object.assign(new Error('Pemindai malware tidak dapat dihubungi. Coba lagi nanti.'), { status: 503, kode: 'pemindai_tidak_tersedia' })));
    s.on('data', (d) => { hasil += d.toString(); });
    s.on('close', () => {
      if (/OK\s*$/.test(hasil.replace(/\0/g, ''))) ok('bersih');
      else if (/FOUND/.test(hasil)) gagal(Object.assign(new Error('Berkas terdeteksi mengandung malware dan ditolak.'), { status: 422, kode: 'malware' }));
      else gagal(Object.assign(new Error('Hasil pemindaian tidak dapat dipastikan. Berkas ditolak.'), { status: 503, kode: 'pemindai_tidak_tersedia' }));
    });
    s.write('zINSTREAM\0');
    for (let i = 0; i < buf.length; i += 65536) {
      const bagian = buf.subarray(i, i + 65536);
      const len = Buffer.alloc(4); len.writeUInt32BE(bagian.length);
      s.write(len); s.write(bagian);
    }
    s.end(Buffer.alloc(4));
  });
}

/** Teks DOCX (word/document.xml) lewat daftar pusat ZIP; tanpa dependensi. */
export function teksDocx(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) return null;
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < n && p + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) return null;
    const metode = buf.readUInt16LE(p + 10); const kecil = buf.readUInt32LE(p + 20); const besar = buf.readUInt32LE(p + 24);
    const panjangNama = buf.readUInt16LE(p + 28); const ekstra = buf.readUInt16LE(p + 30); const komentar = buf.readUInt16LE(p + 32);
    const lokal = buf.readUInt32LE(p + 42); const nama = buf.toString('utf8', p + 46, p + 46 + panjangNama);
    if (nama === 'word/document.xml') {
      if (besar > 20 * 1024 * 1024) return null; // cegah ledakan dekompresi
      const data = buf.subarray(lokal + 30 + buf.readUInt16LE(lokal + 26) + buf.readUInt16LE(lokal + 28), lokal + 30 + buf.readUInt16LE(lokal + 26) + buf.readUInt16LE(lokal + 28) + kecil);
      const xml = (metode === 8 ? inflateRawSync(data, { maxOutputLength: 20 * 1024 * 1024 }) : data).toString('utf8');
      return xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    }
    p += 46 + panjangNama + ekstra + komentar;
  }
  return null;
}

const MAKS_BARIS_BANDING = 1500;
/** Selisih per baris (LCS). Awalan/akhiran sama dipangkas dulu agar dokumen besar yang mirip tetap muat. */
export function selisihBaris(a, b) {
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j); const y = b.slice(i, b.length - j);
  if (x.length > MAKS_BARIS_BANDING || y.length > MAKS_BARIS_BANDING) return null;
  const t = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let r = x.length - 1; r >= 0; r--) for (let c = y.length - 1; c >= 0; c--) t[r][c] = x[r] === y[c] ? t[r + 1][c + 1] + 1 : Math.max(t[r + 1][c], t[r][c + 1]);
  const hasil = a.slice(0, i).map((baris) => ({ t: 'sama', baris }));
  let r = 0; let c = 0;
  while (r < x.length && c < y.length) {
    if (x[r] === y[c]) { hasil.push({ t: 'sama', baris: x[r] }); r++; c++; }
    else if (t[r + 1][c] >= t[r][c + 1]) hasil.push({ t: 'hapus', baris: x[r++] });
    else hasil.push({ t: 'tambah', baris: y[c++] });
  }
  while (r < x.length) hasil.push({ t: 'hapus', baris: x[r++] });
  while (c < y.length) hasil.push({ t: 'tambah', baris: y[c++] });
  return [...hasil, ...a.slice(a.length - j).map((baris) => ({ t: 'sama', baris }))];
}

const teksDari = (buf, tipe) => (tipe === 'text/plain' ? buf.toString('utf8') : tipe === MIME.docx ? teksDocx(buf) : null);

export function pasangBerkas(api, { db, catat, izin, ambilKontrak, bolehLihatDok }) {
  // Pengurai besar hanya di rute ini dan hanya setelah login (pengurai global dibatasi 100 KB).
  api.post('/kontrak/:id/berkas', izin('unggah_dokumen'), express.json({ limit: '5mb' }), async (req, res, next) => {
    try {
      const u = req.pengguna;
      const k = await ambilKontrak(req.params.id, u);
      const kategori = String(req.body?.kategori ?? '');
      const nama = String(req.body?.nama ?? '').trim().replace(/[\\/\0]/g, '_');
      const catatanVersi = String(req.body?.catatan_versi ?? '').trim().slice(0, 500) || null;
      if (!KATEGORI.includes(kategori)) tolak('Kategori dokumen tidak valid.');
      if (!nama || nama.length > 200) tolak('Nama berkas wajib diisi (maks 200 karakter).');
      const b64 = String(req.body?.isi_base64 ?? '');
      if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) tolak('Isi berkas tidak valid.');
      const buf = Buffer.from(b64, 'base64');
      if (!buf.length) tolak('Berkas kosong.');
      if (buf.length > MAKS_BERKAS) tolak(`Berkas terlalu besar (maks ${MAKS_BERKAS / 1024 / 1024} MB).`, 413, 'terlalu_besar');
      const jenis = deteksiJenis(buf, nama);
      const status_pindai = await pindai(buf).catch((e) => tolak(e.message, e.status ?? 503, e.kode ?? 'pemindai_tidak_tersedia'));
      const meta = { sha256: sha256(buf), ukuran: buf.length, tipe: MIME[jenis], status_pindai, catatan_versi: catatanVersi, isi: sandikanBerkas(buf) };
      const dok = await simpanDokumen({ db, catat, req, k, kategori, nama, lokasi: `berkas:${meta.sha256.slice(0, 16)}`, meta });
      res.status(201).json({ ...dok, sha256: meta.sha256, status_pindai });
    } catch (e) { next(e); }
  });

  // Buka berkas unggahan: dekripsi, cocokkan sidik SHA-256, kirim sebagai unduhan.
  api.get('/dokumen/:id/unduh', izin('buka_dokumen'), async (req, res, next) => {
    try {
      const d = await db.satu("SELECT * FROM dokumen WHERE id = $1 AND diarsipkan_pada IS NULL AND sumber = 'unggah'", [Number(req.params.id) || 0]);
      if (!d) tolak('Dokumen tidak ditemukan.', 404, 'tidak_ditemukan');
      const k = await ambilKontrak(d.kontrak_id, req.pengguna);
      if (!bolehLihatDok(req.pengguna, k, d.kategori)) tolak('Dokumen tidak ditemukan.', 404, 'tidak_ditemukan');
      const blob = (await db.satu('SELECT isi FROM dokumen_berkas WHERE dokumen_id = $1', [d.id]))?.isi;
      let isi;
      try { isi = bukaBerkas(blob); } catch { isi = null; }
      if (!isi || sha256(isi) !== d.sha256) {
        await catat(req, 'integritas_gagal', 'dokumen', d.id, d.kategori);
        tolak('Berkas gagal uji keutuhan dan tidak dikirim. Hubungi Admin Sistem.', 500, 'integritas_gagal');
      }
      await catat(req, 'dokumen_dibuka', 'dokumen', d.id, d.kategori);
      res.set({ 'Content-Type': d.tipe, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.nama)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.send(isi);
    } catch (e) { next(e); }
  });

  // Banding dua berkas unggahan pada kontrak yang sama: baris demi baris untuk teks dan DOCX; selain itu metadata.
  api.get('/dokumen/:id/banding/:lain', izin('buka_dokumen'), async (req, res, next) => {
    try {
      const ambil = async (id) => {
        const d = await db.satu("SELECT * FROM dokumen WHERE id = $1 AND diarsipkan_pada IS NULL AND sumber = 'unggah'", [Number(id) || 0]);
        if (!d) tolak('Dokumen tidak ditemukan.', 404, 'tidak_ditemukan');
        const k = await ambilKontrak(d.kontrak_id, req.pengguna);
        if (!bolehLihatDok(req.pengguna, k, d.kategori)) tolak('Dokumen tidak ditemukan.', 404, 'tidak_ditemukan');
        return d;
      };
      const a = await ambil(req.params.id); const b = await ambil(req.params.lain);
      if (a.kontrak_id !== b.kontrak_id) tolak('Kedua dokumen harus dari kontrak yang sama.');
      const info = (d) => ({ id: d.id, nama: d.nama, kategori: d.kategori, versi: d.versi, ukuran: d.ukuran, sha256: d.sha256 });
      const hasil = { dari: info(a), ke: info(b), sama_persis: a.sha256 === b.sha256, baris: null, pesan: null };
      if (!hasil.sama_persis) {
        const muat = async (d) => teksDari(bukaBerkas((await db.satu('SELECT isi FROM dokumen_berkas WHERE dokumen_id = $1', [d.id])).isi), d.tipe);
        const ta = await muat(a); const tb = await muat(b);
        if (ta == null || tb == null) hasil.pesan = 'Pembandingan isi hanya tersedia untuk berkas teks dan DOCX. Unduh kedua versi untuk dibandingkan.';
        else {
          hasil.baris = selisihBaris(ta.split('\n'), tb.split('\n'));
          if (!hasil.baris) hasil.pesan = 'Dokumen terlalu berbeda atau terlalu panjang untuk dibandingkan di sini.';
        }
      }
      await catat(req, 'dokumen_dibanding', 'dokumen', a.id, `${a.id}:${b.id}`);
      res.json(hasil);
    } catch (e) { next(e); }
  });
}
