// Pembatas laju dan pemeriksaan asal permintaan.

// shortcut: penghitung di memori per instance (serverless = longgar). Pindah ke penyimpanan bersama bila perlu batas ketat lintas instance.
export function batasLaju({ jendelaMs = 60_000, maks, kunci = (req) => req.ip }) {
  const peta = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (peta.size > 10_000) for (const [k, v] of peta) if (v.reset <= now) peta.delete(k);
    const k = kunci(req);
    let e = peta.get(k);
    if (!e || e.reset <= now) { e = { n: 0, reset: now + jendelaMs }; peta.set(k, e); }
    e.n += 1;
    if (e.n > maks) {
      res.set('Retry-After', String(Math.ceil((e.reset - now) / 1000)));
      return res.status(429).json({ kode: 'terlalu_banyak', pesan: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' });
    }
    next();
  };
}

/** Tolak permintaan pengubah data yang asalnya bukan situs ini (lapisan tambahan di samping SameSite=Strict). */
export function cekAsal(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const tolakAsal = () => res.status(403).json({ kode: 'asal_tidak_sah', pesan: 'Permintaan ditolak: asal tidak dikenal.' });
  if (req.get('sec-fetch-site') === 'cross-site') return tolakAsal();
  const asal = req.get('origin');
  if (asal) {
    let host = null;
    try { host = new URL(asal).hostname; } catch { /* asal rusak = ditolak */ }
    if (host !== req.hostname) return tolakAsal();
  }
  next();
}
