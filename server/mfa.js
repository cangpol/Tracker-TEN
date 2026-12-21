// MFA TOTP (RFC 6238) tanpa dependensi, penyimpanan rahasia terenkripsi, dan step-up untuk aksi persetujuan.
import { createHmac, createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { ISTIMEWA } from './akses.js';
import { tolak } from './umum.js';

const ABJAD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const LANGKAH_DETIK = 30;
const SEGAR_MS = 10 * 60 * 1000; // aksi persetujuan butuh verifikasi MFA dalam 10 menit terakhir

const base32 = (buf) => {
  let bit = 0; let nilai = 0; let out = '';
  for (const b of buf) {
    nilai = (nilai << 8) | b; bit += 8;
    while (bit >= 5) { out += ABJAD[(nilai >>> (bit - 5)) & 31]; bit -= 5; }
  }
  return bit ? out + ABJAD[(nilai << (5 - bit)) & 31] : out;
};
const dariBase32 = (s) => {
  let bit = 0; let nilai = 0; const out = [];
  for (const c of s.replace(/=+$/, '')) {
    nilai = (nilai << 5) | ABJAD.indexOf(c); bit += 5;
    if (bit >= 8) { out.push((nilai >>> (bit - 8)) & 255); bit -= 8; }
  }
  return Buffer.from(out);
};

export const rahasiaBaru = () => base32(randomBytes(20));

export function kodeTotp(rahasia, langkah) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(langkah));
  const h = createHmac('sha1', dariBase32(rahasia)).update(c).digest();
  const o = h[19] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000)).padStart(6, '0');
}

export const langkahSekarang = (ms = Date.now()) => Math.floor(ms / 1000 / LANGKAH_DETIK);

/** Langkah yang cocok (toleransi ±1 langkah) dan lebih baru dari `terakhir` (cegah pemakaian ulang kode), atau null. */
export function cocokKode(rahasia, kode, terakhir = 0, ms = Date.now()) {
  const k = String(kode ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(k)) return null;
  const sekarang = langkahSekarang(ms);
  for (const l of [sekarang, sekarang - 1, sekarang + 1]) {
    const a = Buffer.from(kodeTotp(rahasia, l));
    if (l > Number(terakhir) && timingSafeEqual(a, Buffer.from(k))) return l;
  }
  return null;
}

export const uriOtp = (rahasia, email) =>
  `otpauth://totp/${encodeURIComponent(`Partnership TEN:${email}`)}?secret=${rahasia}&issuer=${encodeURIComponent('Partnership TEN')}&algorithm=SHA1&digits=6&period=${LANGKAH_DETIK}`;

// Kunci enkripsi rahasia MFA. Produksi: MFA_KEY terpisah dari SESSION_SECRET agar rotasi sesi tidak merusak MFA.
const kunci = () => {
  const bahan = process.env.MFA_KEY || process.env.SESSION_SECRET || (process.env.NODE_ENV === 'production' ? null : 'kunci-mfa-pengembangan');
  if (!bahan) throw new Error('MFA_KEY atau SESSION_SECRET wajib diisi di produksi.');
  return createHash('sha256').update(`mfa:${bahan}`).digest();
};

export function sandikan(rahasia) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', kunci(), iv);
  const isi = Buffer.concat([c.update(rahasia, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), isi].map((b) => b.toString('base64')).join('.');
}

export function bukaSandi(teks) {
  const [iv, tag, isi] = String(teks).split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', kunci(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(isi), d.final()]).toString('utf8');
}

/** MFA wajib untuk peran istimewa: bawaan hanya di produksi, bisa dipaksa dengan MFA_WAJIB=1 atau dimatikan dengan MFA_WAJIB=0. */
const mfaDiwajibkan = () => (process.env.MFA_WAJIB ? process.env.MFA_WAJIB === '1' : process.env.NODE_ENV === 'production');
export const perluMfa = (p) => !p.demo && ISTIMEWA.includes(p.peran) && mfaDiwajibkan();

/** Aksi persetujuan butuh verifikasi MFA segar bila pengguna memakai MFA. Dilempar sebagai 403 'perlu_mfa_ulang'. */
export function stepUp(req) {
  const p = req.pengguna;
  if (!p.mfa_aktif && !perluMfa(p)) return;
  const t = Number(req.session?.mfaSegar) || 0;
  if (Date.now() - t > SEGAR_MS) tolak('Verifikasi ulang MFA dulu untuk aksi ini.', 403, 'perlu_mfa_ulang');
}

/** Pseudonim email untuk pembatasan percobaan login per akun tanpa menyimpan email mentah di log. */
export const sidikEmail = (email) => createHash('sha256').update(String(email)).digest('hex').slice(0, 16);
