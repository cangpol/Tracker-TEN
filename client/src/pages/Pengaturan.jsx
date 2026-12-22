import { useEffect, useState } from 'react';
import { get, kirim } from '../api.js';
import { FormIsian, VerifikasiMfa, Ikon, Status, useData, useSaya, bisa, tanggal } from '../ui.jsx';

const PENERIMA = { pic: 'PIC divisi', legal: 'Legal', direksi: 'Direksi' };
const ACUAN = { berakhir: 'Tanggal berakhir', notice: 'Batas notice' };

/** Pesan sukses/galat bersama untuk tiap bagian. */
function useAksi() {
  const [pesan, setPesan] = useState(''); const [galat, setGalat] = useState(''); const [kode, setKode] = useState(''); const [proses, setProses] = useState(false);
  const jalan = async (fn, ok) => {
    setPesan(''); setGalat(''); setKode(''); setProses(true);
    try { const r = await fn(); if (ok) setPesan(ok); return r; } catch (e) { setGalat(e.message); setKode(e.kode ?? ''); return undefined; } finally { setProses(false); }
  };
  return { pesan, galat, kode, proses, jalan, setGalat, setPesan, bersih: () => { setGalat(''); setKode(''); } };
}
// Aksi yang butuh MFA segar (mis. matriks kewenangan): form verifikasi muncul di tempat, lalu aksi diulang oleh pengguna.
const Umpan = ({ a }) => (<>
  {a.galat && <p className="galat" role="alert">{a.galat}</p>}
  {a.kode === 'perlu_mfa_ulang' && <VerifikasiMfa onSelesai={() => { a.bersih(); a.setPesan('Verifikasi berhasil. Ulangi aksi Anda.'); }} onGalat={a.setGalat} />}
  {a.pesan && <p className="lencana hijau" role="status">{a.pesan}</p>}
</>);

function Divisi() {
  const s = useData(() => get('/divisi'), []);
  const a = useAksi();
  const [f, setF] = useState({ kode: '', nama: '' });
  const tambah = async (e) => {
    e.preventDefault();
    if (await a.jalan(() => kirim('POST', '/divisi', f), 'Divisi ditambahkan.')) { setF({ kode: '', nama: '' }); s.muatUlang(); }
  };
  const ubah = async (d, body, ok) => { if (await a.jalan(() => kirim('PATCH', `/divisi/${d.id}`, body), ok)) s.muatUlang(); };
  const [ed, setEd] = useState(null);
  return (
    <section className="kartu tumpuk" aria-labelledby="h-divisi">
      <div><h2 id="h-divisi">Divisi</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Divisi yang dinonaktifkan tidak muncul di pilihan baru, tetapi kontrak lama tetap utuh.</p></div>
      <Umpan a={a} /><Status s={s} />
      {s.data && (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Kode</th><th>Nama</th><th>Pengguna aktif</th><th>Kontrak</th><th>Status</th><th><span className="sr">Aksi</span></th></tr></thead>
          <tbody>{s.data.map((d) => (
            <tr key={d.id} style={d.aktif ? undefined : { opacity: 0.6 }}>
              <td><strong>{d.kode}</strong></td><td>{d.nama}</td><td>{d.pengguna_aktif}</td><td>{d.kontrak}</td>
              <td>{d.aktif ? <span className="lencana hijau">Aktif</span> : <span className="lencana netral">Nonaktif</span>}</td>
              <td><div className="baris">
                <button className="btn kecil" disabled={a.proses} onClick={() => setEd(d)}>Ubah nama</button>
                <button className="btn kecil" disabled={a.proses} onClick={() => ubah(d, { aktif: !d.aktif }, d.aktif ? 'Divisi dinonaktifkan.' : 'Divisi diaktifkan.')}>{d.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
              </div></td>
            </tr>))}</tbody></table></div>
      )}
      {ed && <FormIsian key={ed.id} judul={`Ubah nama divisi ${ed.kode}`} onTutup={() => setEd(null)} onKirim={(v) => kirim('PATCH', `/divisi/${ed.id}`, { nama: v.nama.trim() }).then(() => s.muatUlang())} kolom={[{ n: 'nama', label: 'Nama divisi', nilai: ed.nama, wajib: true, maks: 100 }]} />}
      <form className="form" onSubmit={tambah}>
        <h3>Tambah divisi</h3>
        <div className="kelompok">
          <label>Kode<small>2–10 karakter, huruf besar/angka</small><input value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value.toUpperCase() })} required maxLength={10} /></label>
          <label>Nama<input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} required maxLength={100} /></label>
        </div>
        <div><button className="btn utama" disabled={a.proses}><Ikon n="tambah" />Tambah divisi</button></div>
      </form>
    </section>
  );
}

function AturanReminder() {
  const s = useData(() => get('/aturan-reminder'), []);
  const a = useAksi();
  const [f, setF] = useState({ acuan: 'berakhir', hari_sebelum: 14, peran_penerima: 'pic' });
  const tambah = async (e) => {
    e.preventDefault();
    if (await a.jalan(() => kirim('POST', '/aturan-reminder', { ...f, hari_sebelum: Number(f.hari_sebelum) }), 'Aturan ditambahkan.')) s.muatUlang();
  };
  const ubah = async (r, body) => { if (await a.jalan(() => kirim('PATCH', `/aturan-reminder/${r.id}`, body), 'Aturan diperbarui.')) s.muatUlang(); };
  const [ed, setEd] = useState(null);
  return (
    <section className="kartu tumpuk" aria-labelledby="h-aturan">
      <div><h2 id="h-aturan">Aturan reminder</h2>
        <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Pengingat dikirim pada H-sekian dari tanggal acuan. Bila beberapa aturan terlewat sekaligus (mis. sistem mati), penerima hanya mendapat satu pengingat terbaru. Aturan tidak dihapus, hanya dinonaktifkan, agar riwayat pengiriman tetap bermakna.</p></div>
      <Umpan a={a} /><Status s={s} />
      {s.data && (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Acuan</th><th>Hari sebelum</th><th>Penerima</th><th>Status</th><th><span className="sr">Aksi</span></th></tr></thead>
          <tbody>{s.data.map((r) => (
            <tr key={r.id} style={r.aktif ? undefined : { opacity: 0.6 }}>
              <td>{ACUAN[r.acuan]}</td><td>H-{r.hari_sebelum}</td><td>{PENERIMA[r.peran_penerima]}</td>
              <td>{r.aktif ? <span className="lencana hijau">Aktif</span> : <span className="lencana netral">Nonaktif</span>}</td>
              <td><div className="baris">
                <button className="btn kecil" disabled={a.proses} onClick={() => setEd(r)}>Ubah hari</button>
                <button className="btn kecil" disabled={a.proses} onClick={() => ubah(r, { aktif: !r.aktif })}>{r.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
              </div></td>
            </tr>))}</tbody></table></div>
      )}
      {ed && <FormIsian key={ed.id} judul="Ubah hari sebelum" onTutup={() => setEd(null)} onKirim={(v) => kirim('PATCH', `/aturan-reminder/${ed.id}`, { hari_sebelum: Number(v.hari) }).then(() => s.muatUlang())} kolom={[{ n: 'hari', label: 'Hari sebelum (1–3650)', tipe: 'number', min: 1, max: 3650, nilai: String(ed.hari_sebelum), wajib: true }]} />}
      <form className="form" onSubmit={tambah}>
        <h3>Tambah aturan</h3>
        <div className="kelompok">
          <label>Acuan<select value={f.acuan} onChange={(e) => setF({ ...f, acuan: e.target.value })}>{Object.entries(ACUAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Hari sebelum<input type="number" min="1" max="3650" value={f.hari_sebelum} onChange={(e) => setF({ ...f, hari_sebelum: e.target.value })} required /></label>
          <label>Penerima<select value={f.peran_penerima} onChange={(e) => setF({ ...f, peran_penerima: e.target.value })}>{Object.entries(PENERIMA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
        <div><button className="btn utama" disabled={a.proses}><Ikon n="tambah" />Tambah aturan</button></div>
      </form>
    </section>
  );
}

function HariLibur() {
  const s = useData(() => get('/hari-libur'), []);
  const a = useAksi();
  const [f, setF] = useState({ tanggal: '', keterangan: '' });
  const tambah = async (e) => {
    e.preventDefault();
    if (await a.jalan(() => kirim('POST', '/hari-libur', f), 'Hari libur ditambahkan.')) { setF({ tanggal: '', keterangan: '' }); s.muatUlang(); }
  };
  const ubah = async (h, body, ok) => { if (await a.jalan(() => kirim('PATCH', `/hari-libur/${h.id}`, body), ok)) s.muatUlang(); };
  const [ed, setEd] = useState(null);
  return (
    <section className="kartu tumpuk" aria-labelledby="h-libur">
      <div><h2 id="h-libur">Hari libur</h2>
        <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Tenggat SLA dihitung dalam hari kerja: Senin–Jumat, di luar tanggal aktif di daftar ini. Perubahan langsung menggeser tenggat kontrak yang sedang diproses. Tanggal tidak dihapus, hanya dinonaktifkan.</p></div>
      <Umpan a={a} /><Status s={s} />
      {s.data && (s.data.length === 0 ? <p className="kosong">Belum ada hari libur. Saat ini hanya Sabtu dan Minggu yang dilewati.</p> : (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Status</th><th><span className="sr">Aksi</span></th></tr></thead>
          <tbody>{s.data.map((h) => (
            <tr key={h.id} style={h.aktif ? undefined : { opacity: 0.6 }}>
              <td>{tanggal(h.tanggal)}</td><td>{h.keterangan}</td>
              <td>{h.aktif ? <span className="lencana hijau">Aktif</span> : <span className="lencana netral">Nonaktif</span>}</td>
              <td><div className="baris">
                <button className="btn kecil" disabled={a.proses} onClick={() => setEd(h)}>Ubah keterangan</button>
                <button className="btn kecil" disabled={a.proses} onClick={() => ubah(h, { aktif: !h.aktif }, h.aktif ? 'Hari libur dinonaktifkan.' : 'Hari libur diaktifkan.')}>{h.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
              </div></td>
            </tr>))}</tbody></table></div>
      ))}
      {ed && <FormIsian key={ed.id} judul="Ubah keterangan hari libur" onTutup={() => setEd(null)} onKirim={(v) => kirim('PATCH', `/hari-libur/${ed.id}`, { keterangan: v.keterangan.trim() }).then(() => s.muatUlang())} kolom={[{ n: 'keterangan', label: 'Keterangan', nilai: ed.keterangan, wajib: true, maks: 150 }]} />}
      <form className="form" onSubmit={tambah}>
        <h3>Tambah hari libur</h3>
        <div className="kelompok">
          <label>Tanggal<input type="date" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} required /></label>
          <label>Keterangan<input value={f.keterangan} onChange={(e) => setF({ ...f, keterangan: e.target.value })} required maxLength={150} /></label>
        </div>
        <div><button className="btn utama" disabled={a.proses}><Ikon n="tambah" />Tambah hari libur</button></div>
      </form>
    </section>
  );
}

function Ambang() {
  const s = useData(() => get('/pengaturan'), []);
  const a = useAksi();
  const [f, setF] = useState(null);
  useEffect(() => { if (s.data) setF(s.data); }, [s.data]);
  const simpan = async (e) => {
    e.preventDefault();
    if (await a.jalan(() => kirim('PATCH', '/pengaturan', f), 'Pengaturan disimpan.')) s.muatUlang();
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <section className="kartu tumpuk" aria-labelledby="h-amb">
      <div><h2 id="h-amb">Ambang dan aturan bisnis</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Berlaku segera di seluruh aplikasi. Perubahan tercatat di audit log (tanpa nilainya).</p></div>
      <Umpan a={a} /><Status s={s} />
      {f && (
        <form className="form" onSubmit={simpan}>
          <div className="kelompok">
            <label>Batas kuning (hari)<small>Sisa ≤ nilai ini = perlu perhatian</small><input type="number" min="1" max="3650" value={f.batas_kuning_hari} onChange={set('batas_kuning_hari')} required /></label>
            <label>Batas oranye (hari)<small>Sisa ≤ nilai ini = segera perpanjang</small><input type="number" min="1" max="3650" value={f.batas_oranye_hari} onChange={set('batas_oranye_hari')} required /></label>
            <label>Ambang persetujuan Direksi<small>Nilai kontrak ≥ angka ini wajib disetujui Direksi. 0 = nonaktif (risiko tinggi tetap wajib).</small>
              <input inputMode="decimal" value={f.ambang_direksi} onChange={set('ambang_direksi')} required pattern="\d{1,16}(\.\d{1,2})?" /></label>
            <label className="lebar">Domain tautan dokumen yang diizinkan<small>Pisahkan dengan koma. Subdomain ikut diizinkan.</small>
              <input value={f.domain_tautan_diizinkan} onChange={set('domain_tautan_diizinkan')} required /></label>
          </div>
          <div><button className="btn utama" disabled={a.proses}>{a.proses ? 'Menyimpan…' : 'Simpan pengaturan'}</button></div>
        </form>
      )}
    </section>
  );
}

const LABEL_SLA = { seleksi: 'Seleksi', kajian_persetujuan: 'Kajian dan persetujuan', brief: 'Brief', cek_kelengkapan: 'Cek kelengkapan', analisis: 'Analisis Legal', draf: 'Penyusunan draf', konfirmasi_draf: 'Konfirmasi draf', negosiasi: 'Negosiasi', finalisasi: 'Finalisasi', persetujuan_final: 'Persetujuan final', serah_terima: 'Serah terima' };
function TargetSla() {
  const s = useData(() => get('/sla-target'), []);
  const a = useAksi();
  const [f, setF] = useState(null);
  useEffect(() => { if (s.data) setF(s.data); }, [s.data]);
  const simpan = async (e) => {
    e.preventDefault();
    if (await a.jalan(() => kirim('PATCH', '/sla-target', f), 'Target SLA disimpan.')) s.muatUlang();
  };
  return (
    <section className="kartu tumpuk" aria-labelledby="h-sla">
      <div><h2 id="h-sla">Target SLA per tahap</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Batas waktu tiap tahap dalam hari kerja (Senin–Jumat di luar hari libur). Berlaku segera untuk hitungan keterlambatan dan eskalasi. Perubahan tercatat di audit log.</p></div>
      <Umpan a={a} /><Status s={s} />
      {f && (
        <form className="form" onSubmit={simpan}>
          <div className="kelompok">
            {Object.keys(f).map((k) => (
              <label key={k}>{LABEL_SLA[k] ?? k}<small>hari kerja</small>
                <input type="number" min="1" max="60" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required /></label>))}
          </div>
          <div><button className="btn utama" disabled={a.proses}>{a.proses ? 'Menyimpan…' : 'Simpan target'}</button></div>
        </form>
      )}
    </section>
  );
}

/** Matriks kewenangan (DoA): aturan yang menambah syarat Finance/Direksi. Diubah Direksi; lainnya hanya melihat. */
function Kewenangan({ ubah }) {
  const s = useData(() => get('/kewenangan'), []);
  const master = useData(() => get('/master'), []);
  const a = useAksi();
  const KOSONG = { nama: '', jenis_dokumen: '', risiko: '', nilai_min: '0', nilai_maks: '', wajib_finance: false, wajib_direksi: true };
  const [f, setF] = useState(KOSONG);
  const [sim, setSim] = useState({ jenis: 'MoU', risiko: 'sedang', nilai: '0', hasil: null });
  const tambah = async (e) => {
    e.preventDefault();
    const body = { ...f, jenis_dokumen: f.jenis_dokumen || null, risiko: f.risiko || null, nilai_maks: f.nilai_maks === '' ? null : f.nilai_maks };
    if (await a.jalan(() => kirim('POST', '/kewenangan', body), 'Aturan ditambahkan.')) { setF(KOSONG); s.muatUlang(); }
  };
  const aktifkan = async (r) => { if (await a.jalan(() => kirim('PATCH', `/kewenangan/${r.id}`, { aktif: !r.aktif }), r.aktif ? 'Aturan dinonaktifkan.' : 'Aturan diaktifkan.')) s.muatUlang(); };
  const simulasi = async (e) => {
    e.preventDefault();
    const h = await a.jalan(() => get(`/kewenangan/simulasi?jenis=${encodeURIComponent(sim.jenis)}&risiko=${sim.risiko}&nilai=${encodeURIComponent(sim.nilai)}`));
    if (h) setSim({ ...sim, hasil: h.tahap });
  };
  const jenis = master.data?.jenis_dokumen ?? [];
  const NAMA = { legal: 'Legal', finance: 'Finance', direksi: 'Direksi' };
  return (
    <section className="kartu tumpuk" aria-labelledby="h-doa">
      <div><h2 id="h-doa">Matriks kewenangan</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Aturan di sini hanya menambah syarat persetujuan. Aturan dasar tetap berlaku: bernilai wajib Finance; risiko tinggi atau di atas ambang wajib Direksi. Perubahan tercatat di audit log.</p></div>
      <Umpan a={a} /><Status s={s} />
      {s.data && (s.data.length === 0 ? <p className="sub" style={{ margin: 0 }}>Belum ada aturan tambahan.</p> : (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Aturan</th><th>Jenis</th><th>Risiko</th><th>Rentang nilai</th><th>Wajib</th><th>Status</th>{ubah && <th><span className="sr">Aksi</span></th>}</tr></thead>
          <tbody>{s.data.map((r) => (
            <tr key={r.id} style={r.aktif ? undefined : { opacity: 0.6 }}>
              <td><strong>{r.nama}</strong></td><td>{r.jenis_dokumen ?? 'Semua'}</td><td>{r.risiko ?? 'Semua'}</td>
              <td>{Number(r.nilai_min).toLocaleString('id-ID')} – {r.nilai_maks == null ? '∞' : Number(r.nilai_maks).toLocaleString('id-ID')}</td>
              <td>{[r.wajib_finance && 'Finance', r.wajib_direksi && 'Direksi'].filter(Boolean).join(' + ')}</td>
              <td>{r.aktif ? <span className="lencana hijau">Aktif</span> : <span className="lencana netral">Nonaktif</span>}</td>
              {ubah && <td><button className="btn kecil" disabled={a.proses} onClick={() => aktifkan(r)}>{r.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button></td>}
            </tr>))}</tbody></table></div>
      ))}
      <form className="form" onSubmit={simulasi}>
        <h3>Simulasi tahap persetujuan</h3>
        <div className="kelompok">
          <label>Jenis dokumen<select value={sim.jenis} onChange={(e) => setSim({ ...sim, jenis: e.target.value, hasil: null })}>{jenis.map((j) => <option key={j}>{j}</option>)}</select></label>
          <label>Risiko<select value={sim.risiko} onChange={(e) => setSim({ ...sim, risiko: e.target.value, hasil: null })}>{['rendah', 'sedang', 'tinggi'].map((j) => <option key={j}>{j}</option>)}</select></label>
          <label>Nilai kontrak<input inputMode="decimal" value={sim.nilai} onChange={(e) => setSim({ ...sim, nilai: e.target.value, hasil: null })} /></label>
        </div>
        <div><button className="btn" disabled={a.proses}>Lihat tahap</button>{sim.hasil && <span style={{ marginLeft: 12 }}>{sim.hasil.map((t) => NAMA[t]).join(' → ')} → Tanda tangan</span>}</div>
      </form>
      {ubah && (
        <form className="form" onSubmit={tambah}>
          <h3>Tambah aturan</h3>
          <div className="kelompok">
            <label>Nama<input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} required maxLength={150} /></label>
            <label>Jenis dokumen<select value={f.jenis_dokumen} onChange={(e) => setF({ ...f, jenis_dokumen: e.target.value })}><option value="">Semua</option>{jenis.map((j) => <option key={j}>{j}</option>)}</select></label>
            <label>Risiko<select value={f.risiko} onChange={(e) => setF({ ...f, risiko: e.target.value })}><option value="">Semua</option>{['rendah', 'sedang', 'tinggi'].map((j) => <option key={j}>{j}</option>)}</select></label>
            <label>Nilai minimum<input inputMode="decimal" value={f.nilai_min} onChange={(e) => setF({ ...f, nilai_min: e.target.value })} /></label>
            <label>Nilai di bawah (kosong = tanpa batas)<input inputMode="decimal" value={f.nilai_maks} onChange={(e) => setF({ ...f, nilai_maks: e.target.value })} /></label>
          </div>
          <div className="baris">
            <label style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={f.wajib_finance} onChange={(e) => setF({ ...f, wajib_finance: e.target.checked })} style={{ width: 'auto' }} />Wajib Finance</label>
            <label style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={f.wajib_direksi} onChange={(e) => setF({ ...f, wajib_direksi: e.target.checked })} style={{ width: 'auto' }} />Wajib Direksi</label>
          </div>
          <div><button className="btn utama" disabled={a.proses}><Ikon n="tambah" />Tambah aturan</button></div>
        </form>
      )}
    </section>
  );
}

function Entitas() {
  const s = useData(() => get('/entitas'), []);
  const a = useAksi();
  const [f, setF] = useState({ kode: '', nama: '' });
  const [ed, setEd] = useState(null);
  const tambah = async (e) => {
    e.preventDefault();
    if (await a.jalan(() => kirim('POST', '/entitas', f), 'Entitas ditambahkan.')) { setF({ kode: '', nama: '' }); s.muatUlang(); }
  };
  const ubah = async (x, body, ok) => { if (await a.jalan(() => kirim('PATCH', `/entitas/${x.id}`, body), ok)) s.muatUlang(); };
  return (
    <section className="kartu tumpuk" aria-labelledby="h-entitas">
      <div><h2 id="h-entitas">Entitas</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Entitas pemilik kontrak. Kode menjadi awalan nomor registrasi dan tidak bisa diubah. Entitas nonaktif tidak muncul di pilihan baru.</p></div>
      <Umpan a={a} /><Status s={s} />
      {s.data && (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Kode</th><th>Nama</th><th>Status</th><th><span className="sr">Aksi</span></th></tr></thead>
          <tbody>{s.data.map((x) => (
            <tr key={x.id} style={x.aktif ? undefined : { opacity: 0.6 }}>
              <td><strong>{x.kode}</strong></td><td>{x.nama}</td>
              <td>{x.aktif ? <span className="lencana hijau">Aktif</span> : <span className="lencana netral">Nonaktif</span>}</td>
              <td><div className="baris">
                <button className="btn kecil" disabled={a.proses} onClick={() => setEd(x)}>Ubah nama</button>
                <button className="btn kecil" disabled={a.proses} onClick={() => ubah(x, { aktif: !x.aktif }, x.aktif ? 'Entitas dinonaktifkan.' : 'Entitas diaktifkan.')}>{x.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
              </div></td>
            </tr>))}</tbody></table></div>
      )}
      {ed && <FormIsian key={ed.id} judul={`Ubah nama entitas ${ed.kode}`} onTutup={() => setEd(null)} onKirim={(v) => kirim('PATCH', `/entitas/${ed.id}`, { nama: v.nama.trim() }).then(() => s.muatUlang())} kolom={[{ n: 'nama', label: 'Nama entitas', nilai: ed.nama, wajib: true, maks: 150 }]} />}
      <form className="form" onSubmit={tambah}>
        <h3>Tambah entitas</h3>
        <div className="kelompok">
          <label>Kode<small>2–10 karakter, huruf besar/angka. Tidak bisa diubah.</small><input value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value.toUpperCase() })} required maxLength={10} /></label>
          <label>Nama<input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} required maxLength={150} /></label>
        </div>
        <div><button className="btn utama" disabled={a.proses}><Ikon n="tambah" />Tambah entitas</button></div>
      </form>
    </section>
  );
}

function Klausul({ ubah: bisaUbah }) {
  const s = useData(() => get('/klausul'), []);
  const a = useAksi();
  const [f, setF] = useState({ kode: '', judul: '', teks_standar: '', wajib: false, bobot: 5 });
  const [ed, setEd] = useState(null);
  const tambah = async (e) => {
    e.preventDefault();
    if (await a.jalan(() => kirim('POST', '/klausul', { ...f, bobot: Number(f.bobot) }), 'Klausul ditambahkan.')) { setF({ kode: '', judul: '', teks_standar: '', wajib: false, bobot: 5 }); s.muatUlang(); }
  };
  const aktifkan = async (c) => { if (await a.jalan(() => kirim('PATCH', `/klausul/${c.id}`, { aktif: !c.aktif }), c.aktif ? 'Klausul dinonaktifkan.' : 'Klausul diaktifkan.')) s.muatUlang(); };
  return (
    <section className="kartu tumpuk" aria-labelledby="h-klausul-master">
      <div><h2 id="h-klausul-master">Klausul standar</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Register klausul untuk penilaian kontrak. Klausul wajib yang belum dinilai atau menyimpang menaikkan skor risiko sesuai bobot (1–10; wajib dihitung dua kali lipat). Kode tidak bisa diubah.</p></div>
      <Umpan a={a} /><Status s={s} />
      {s.data && (s.data.length === 0 ? <p className="kosong">Belum ada klausul.</p> : (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Kode</th><th>Judul</th><th>Wajib</th><th>Bobot</th><th>Status</th>{bisaUbah && <th><span className="sr">Aksi</span></th>}</tr></thead>
          <tbody>{s.data.map((c) => (
            <tr key={c.id} style={c.aktif ? undefined : { opacity: 0.6 }}>
              <td><strong>{c.kode}</strong></td><td>{c.judul}<div className="sub" style={{ whiteSpace: 'pre-wrap' }}>{c.teks_standar.length > 140 ? `${c.teks_standar.slice(0, 140)}…` : c.teks_standar}</div></td>
              <td>{c.wajib ? 'Ya' : 'Tidak'}</td><td>{c.bobot}</td>
              <td>{c.aktif ? <span className="lencana hijau">Aktif</span> : <span className="lencana netral">Nonaktif</span>}</td>
              {bisaUbah && <td><div className="baris">
                <button className="btn kecil" disabled={a.proses} onClick={() => setEd(c)}>Ubah</button>
                <button className="btn kecil" disabled={a.proses} onClick={() => aktifkan(c)}>{c.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
              </div></td>}
            </tr>))}</tbody></table></div>
      ))}
      {bisaUbah && ed && <FormIsian key={ed.id} judul={`Ubah klausul ${ed.kode}`} onTutup={() => setEd(null)}
        onKirim={(v) => kirim('PATCH', `/klausul/${ed.id}`, { judul: v.judul.trim(), teks_standar: v.teks_standar.trim(), wajib: v.wajib === 'ya', bobot: Number(v.bobot) }).then(() => s.muatUlang())}
        kolom={[{ n: 'judul', label: 'Judul', nilai: ed.judul, wajib: true, maks: 150 }, { n: 'bobot', label: 'Bobot (1–10)', tipe: 'number', min: 1, max: 10, nilai: String(ed.bobot), wajib: true },
          { n: 'wajib', label: 'Klausul wajib', opsi: [['tidak', 'Tidak'], ['ya', 'Ya']], nilai: ed.wajib ? 'ya' : 'tidak' }, { n: 'teks_standar', label: 'Teks standar', area: true, nilai: ed.teks_standar, wajib: true, maks: 5000 }]} />}
      {bisaUbah && (
        <form className="form" onSubmit={tambah}>
          <h3>Tambah klausul</h3>
          <div className="kelompok">
            <label>Kode<small>Contoh: TT-1, GOV-LAW</small><input value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value.toUpperCase() })} required maxLength={30} /></label>
            <label>Judul<input value={f.judul} onChange={(e) => setF({ ...f, judul: e.target.value })} required maxLength={150} /></label>
            <label>Bobot (1–10)<input type="number" min="1" max="10" value={f.bobot} onChange={(e) => setF({ ...f, bobot: e.target.value })} required /></label>
            <label><span>Klausul wajib</span><select value={f.wajib ? 'ya' : 'tidak'} onChange={(e) => setF({ ...f, wajib: e.target.value === 'ya' })}><option value="tidak">Tidak</option><option value="ya">Ya</option></select></label>
            <label className="lebar">Teks standar<textarea rows={4} value={f.teks_standar} onChange={(e) => setF({ ...f, teks_standar: e.target.value })} required maxLength={5000} /></label>
          </div>
          <div><button className="btn utama" disabled={a.proses}><Ikon n="tambah" />Tambah klausul</button></div>
        </form>
      )}
    </section>
  );
}

const HASIL_DD = { lolos: 'Lolos', perlu_tinjauan: 'Perlu tinjauan', gagal: 'Gagal' };
const JENIS_DD_LABEL = { kyc: 'KYC', sanksi: 'Sanksi', pep: 'PEP', antisuap: 'Anti-suap', konflik_kepentingan: 'Konflik kepentingan' };
const STATUS_DD_LABEL = { belum: 'Belum diperiksa', lolos: 'Lolos', kedaluwarsa: 'Kedaluwarsa', perlu_tinjauan: 'Perlu tinjauan', gagal: 'Gagal' };
const hariIniIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

function ProfilCounterparty({ id, tutup, muatDaftar }) {
  const s = useData(() => get(`/counterparty/${id}`), [id]);
  const [form, setForm] = useState(null);
  const c = s.data;
  const segar = () => { s.muatUlang(); muatDaftar(); };
  return (
    <div className="kartu tumpuk" style={{ background: 'var(--bg, #f7f8fc)' }}>
      <div className="baris" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>{c ? c.nama : 'Memuat…'}</h3><button className="btn kecil" onClick={tutup}>Tutup</button></div>
      <Status s={s} />
      {c && (<>
        <dl className="info">{[['Jenis', c.jenis || '—'], ['NPWP', c.npwp || '—'], ['Kontak', c.kontak_nama || '—'], ['Email', c.kontak_email || '—'], ['Telepon', c.kontak_telepon || '—'], ['Alamat', c.alamat || '—']]
          .map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <div><button className="btn kecil" onClick={() => setForm('profil')}>Ubah profil</button></div>
        <h3 style={{ marginBottom: 0 }}>Status due diligence {c.due_diligence.lengkap ? <span className="lencana hijau">Lengkap</span> : <span className="lencana merah">Belum lengkap</span>}</h3>
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Pemeriksaan</th><th>Wajib</th><th>Status</th><th>Tanggal</th><th>Berlaku sampai</th></tr></thead>
          <tbody>{c.due_diligence.butir.map((b) => (
            <tr key={b.jenis}><td>{JENIS_DD_LABEL[b.jenis]}</td><td>{b.wajib ? 'Ya' : 'Tidak'}</td>
              <td><span className={`lencana ${b.status === 'lolos' ? 'hijau' : b.status === 'belum' ? 'netral' : 'merah'}`}>{STATUS_DD_LABEL[b.status]}</span></td>
              <td>{b.tanggal ? tanggal(b.tanggal) : '—'}</td><td>{b.berlaku_sampai ? tanggal(b.berlaku_sampai) : '—'}</td></tr>))}</tbody></table></div>
        <div><button className="btn utama" onClick={() => setForm('dd')}>Catat pemeriksaan</button></div>
        {form === 'dd' && <FormIsian judul="Catat pemeriksaan due diligence" onTutup={() => setForm(null)} onKirim={(v) => kirim('POST', `/counterparty/${id}/due-diligence`, v).then(segar)}
          kolom={[{ n: 'jenis', label: 'Pemeriksaan', opsi: Object.entries(JENIS_DD_LABEL) }, { n: 'hasil', label: 'Hasil', opsi: Object.entries(HASIL_DD) },
            { n: 'tanggal', label: 'Tanggal pemeriksaan', tipe: 'date', nilai: hariIniIso(), wajib: true }, { n: 'berlaku_sampai', label: 'Berlaku sampai', tipe: 'date', wajib: true },
            { n: 'bukti_lokasi', label: 'Lokasi bukti (tautan atau lokasi arsip)', maks: 500 }, { n: 'catatan', label: 'Catatan (wajib bila hasil bukan lolos)', area: true, maks: 2000 }]} />}
        {form === 'profil' && <FormIsian judul="Ubah profil counterparty" onTutup={() => setForm(null)} onKirim={(v) => kirim('PATCH', `/counterparty/${id}`, v).then(segar)}
          kolom={[{ n: 'jenis', label: 'Jenis', opsi: [['', '—'], ['sekolah', 'Sekolah'], ['institusi', 'Institusi'], ['vendor', 'Vendor'], ['klien', 'Klien'], ['pemerintah', 'Pemerintah']], nilai: c.jenis ?? '' },
            { n: 'npwp', label: 'NPWP', nilai: c.npwp ?? '', maks: 30 }, { n: 'kontak_nama', label: 'Nama kontak', nilai: c.kontak_nama ?? '', maks: 150 }, { n: 'kontak_email', label: 'Email kontak', tipe: 'email', nilai: c.kontak_email ?? '', maks: 200 },
            { n: 'kontak_telepon', label: 'Telepon', nilai: c.kontak_telepon ?? '', maks: 40 }, { n: 'alamat', label: 'Alamat', area: true, nilai: c.alamat ?? '', maks: 500 }]} />}
        {c.riwayat.length > 0 && <><h3 style={{ marginBottom: 0 }}>Riwayat pemeriksaan</h3><ul>{c.riwayat.map((r) => <li key={r.id}>{JENIS_DD_LABEL[r.jenis]}: <strong>{HASIL_DD[r.hasil]}</strong> · {tanggal(r.tanggal)} s.d. {tanggal(r.berlaku_sampai)} · {r.dicatat_nama}{r.catatan && ` · ${r.catatan}`}</li>)}</ul></>}
      </>)}
    </div>
  );
}

function DueDiligence() {
  const s = useData(() => get('/counterparty'), []);
  const [buka, setBuka] = useState(null);
  return (
    <section className="kartu tumpuk" aria-labelledby="h-dd">
      <div><h2 id="h-dd">Counterparty dan due diligence</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Profil mitra dan hasil pemeriksaan (KYC, sanksi, PEP, anti-suap, konflik kepentingan). Hasil bersifat tambah-saja: pemeriksaan baru menggantikan yang lama tanpa menghapus riwayat. Kontrak tidak bisa maju dari Review Legal bila pemeriksaan wajib belum lolos.</p></div>
      <Status s={s} />
      {s.data && (s.data.length === 0 ? <p className="kosong">Belum ada counterparty.</p> : (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Counterparty</th><th>Jenis</th><th>Kontrak</th><th>Due diligence</th><th><span className="sr">Aksi</span></th></tr></thead>
          <tbody>{s.data.map((c) => (
            <tr key={c.id}><td><strong>{c.nama}</strong></td><td>{c.jenis || '—'}</td><td>{c.kontrak}</td>
              <td>{c.due_diligence_lengkap ? <span className="lencana hijau">Lengkap</span> : <span className="lencana merah">Belum lengkap</span>}</td>
              <td><button className="btn kecil" onClick={() => setBuka(buka === c.id ? null : c.id)}>{buka === c.id ? 'Tutup' : 'Kelola'}</button></td></tr>))}</tbody></table></div>
      ))}
      {buka && <ProfilCounterparty key={buka} id={buka} tutup={() => setBuka(null)} muatDaftar={s.muatUlang} />}
    </section>
  );
}

function KebijakanDD({ ubah: bisaUbah }) {
  const s = useData(() => get('/due-diligence/kebijakan'), []);
  const [f, setF] = useState(null);
  const [galat, setGalat] = useState(''); const [pesan, setPesan] = useState(''); const [proses, setProses] = useState(false); const [perluMfa, setPerluMfa] = useState(false);
  const k = s.data;
  const mulai = () => { setF({ wajib: k.wajib, jenis_wajib: k.jenis_wajib }); setPesan(''); setGalat(''); };
  const simpan = async () => {
    setProses(true); setGalat(''); setPesan('');
    try { await kirim('PATCH', '/due-diligence/kebijakan', f); setF(null); setPesan('Kebijakan diperbarui.'); s.muatUlang(); }
    catch (e) { if (e.kode === 'perlu_mfa_ulang') setPerluMfa(true); setGalat(e.message); } finally { setProses(false); }
  };
  const alih = (j) => setF({ ...f, jenis_wajib: f.jenis_wajib.includes(j) ? f.jenis_wajib.filter((x) => x !== j) : [...f.jenis_wajib, j] });
  return (
    <section className="kartu tumpuk" aria-labelledby="h-kebdd">
      <div><h2 id="h-kebdd">Kebijakan due diligence</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Menentukan apakah kontrak boleh maju dari Review Legal dan pemeriksaan apa yang wajib lolos. Hanya Direksi yang dapat mengubahnya, dengan verifikasi MFA, dan setiap perubahan tercatat di audit log.</p></div>
      <Status s={s} />
      {galat && <p className="galat" role="alert">{galat}</p>}{pesan && <p className="lencana hijau" role="status">{pesan}</p>}
      {perluMfa && <VerifikasiMfa onSelesai={() => { setPerluMfa(false); setGalat(''); }} onGalat={setGalat} />}
      {k && !f && (<>
        <p>Gerbang due diligence: {k.wajib ? <span className="lencana hijau">Aktif</span> : <span className="lencana merah">Mati</span>}</p>
        <p>Pemeriksaan wajib: <strong>{k.jenis_wajib.length ? k.jenis_wajib.map((j) => JENIS_DD_LABEL[j]).join(', ') : '—'}</strong></p>
        {bisaUbah && <div><button className="btn" onClick={mulai}>Ubah kebijakan</button></div>}
      </>)}
      {k && f && (
        <form className="form" onSubmit={(e) => { e.preventDefault(); simpan(); }}>
          <label><span><input type="checkbox" checked={f.wajib} onChange={(e) => setF({ ...f, wajib: e.target.checked })} /> Wajibkan due diligence sebelum kontrak maju dari Review Legal</span></label>
          <fieldset disabled={!f.wajib} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600 }}>Pemeriksaan wajib lolos</legend>
            {k.jenis_tersedia.map((j) => <label key={j}><span><input type="checkbox" checked={f.jenis_wajib.includes(j)} onChange={() => alih(j)} /> {JENIS_DD_LABEL[j]}</span></label>)}
          </fieldset>
          <div className="baris"><button className="btn utama" disabled={proses}>{proses ? 'Menyimpan…' : 'Simpan kebijakan'}</button><button type="button" className="btn" onClick={() => setF(null)}>Batal</button></div>
        </form>
      )}
    </section>
  );
}

function Kebijakan() {
  const s = useData(() => get('/kebijakan'), []);
  const [ed, setEd] = useState(null);
  const [pesan, setPesan] = useState(''); const [galatMfa, setGalatMfa] = useState(''); const [perluMfa, setPerluMfa] = useState(false);
  const tampil = (k) => (k.tipe === 'logika' ? (k.nilai === '1' ? <span className="lencana hijau">Ya</span> : <span className="lencana merah">Tidak</span>) : k.tipe === 'angka' && k.nilai === '0' ? 'Mati (0)' : k.nilai);
  const kolom = (k) => (k.tipe === 'logika'
    ? [{ n: 'nilai', label: k.label, opsi: [['1', 'Ya'], ['0', 'Tidak']], nilai: k.nilai }]
    : [{ n: 'nilai', label: k.label, tipe: k.tipe === 'angka' ? 'number' : 'text', nilai: k.nilai, wajib: true, maks: 20 }]);
  const kirimUbah = async (k, v) => {
    setPesan('');
    try { await kirim('PATCH', '/kebijakan', { [k.kunci]: v.nilai }); setPesan('Kebijakan diperbarui.'); setPerluMfa(false); s.muatUlang(); }
    catch (e) { if (e.kode === 'perlu_mfa_ulang') setPerluMfa(true); throw e; }
  };
  return (
    <section className="kartu tumpuk" aria-labelledby="h-kebijakan">
      <div><h2 id="h-kebijakan">Kebijakan operasional</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Gerbang kepatuhan dan tenggat persetujuan diubah Direksi. Angka pelindungan data pribadi diubah Legal. Setiap perubahan butuh verifikasi MFA dan tercatat di audit log dengan nilai lama dan baru.</p></div>
      <Status s={s} />
      {pesan && <p className="lencana hijau" role="status">{pesan}</p>}
      {perluMfa && <><VerifikasiMfa onSelesai={() => { setPerluMfa(false); setGalatMfa(''); setPesan('Verifikasi berhasil. Simpan ulang perubahan Anda.'); }} onGalat={setGalatMfa} />{galatMfa && <p className="galat" role="alert">{galatMfa}</p>}</>}
      {s.data && (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Kebijakan</th><th>Nilai</th><th>Diubah oleh</th><th><span className="sr">Aksi</span></th></tr></thead>
          <tbody>{s.data.map((k) => (
            <tr key={k.kunci}>
              <td><strong>{k.label}</strong><div className="sub">{k.ket}</div></td><td>{tampil(k)}</td>
              <td>{k.izin === 'kelola_pdp' ? 'Legal' : 'Direksi'}</td>
              <td>{k.bisa_ubah && <button className="btn kecil" onClick={() => { setPesan(''); setEd(k); }}>Ubah</button>}</td>
            </tr>))}</tbody></table></div>
      )}
      {ed && <FormIsian key={ed.kunci} judul={`Ubah: ${ed.label}`} onTutup={() => setEd(null)} onKirim={(v) => kirimUbah(ed, v)} kolom={kolom(ed)} />}
    </section>
  );
}

const LENCANA_KONFIG = { ok: ['hijau', 'Sesuai'], peringatan: ['oranye', 'Perlu perhatian'], info: ['netral', 'Info'] };
function Konfigurasi() {
  const s = useData(() => get('/admin/konfigurasi'), []);
  const perhatian = s.data?.filter((x) => x.status === 'peringatan').length ?? 0;
  return (
    <section className="kartu tumpuk" aria-labelledby="h-konfig">
      <div><h2 id="h-konfig">Konfigurasi lingkungan</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Hanya status, tanpa nilai rahasia. Diubah lewat variabel lingkungan di server (bukan lewat aplikasi) karena menyangkut kunci dan infrastruktur. Gunakan sebagai daftar periksa sebelum peluncuran.</p></div>
      <Status s={s} />
      {s.data && (<>
        <p role="status">{perhatian ? <span className="lencana oranye">{perhatian} butir perlu perhatian</span> : <span className="lencana hijau">Semua butir penting sesuai</span>}</p>
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Butir</th><th>Status</th></tr></thead>
          <tbody>{s.data.map((x) => (
            <tr key={x.kunci}><td><strong>{x.label}</strong><div className="sub">{x.ket}</div></td>
              <td><span className={`lencana ${LENCANA_KONFIG[x.status][0]}`}>{LENCANA_KONFIG[x.status][1]}</span></td></tr>))}</tbody></table></div>
      </>)}
    </section>
  );
}

export default function Pengaturan() {
  const saya = useSaya();
  return (
    <>
      <div className="kepala"><div><h1>Pengaturan</h1><p>Sesuai peran Anda: {saya.peran_label}.</p></div></div>
      <div className="tumpuk">
        {bisa(saya, 'kelola_divisi') && <Divisi />}
        {bisa(saya, 'dashboard_sistem') && <Konfigurasi />}
        {bisa(saya, 'kelola_master_bisnis') && <Entitas />}
        {bisa(saya, 'kelola_master_bisnis') && <Ambang />}
        {bisa(saya, 'kelola_master_bisnis') && <AturanReminder />}
        {bisa(saya, 'kelola_master_bisnis') && <TargetSla />}
        {bisa(saya, 'lihat_kewenangan') && <Kewenangan ubah={bisa(saya, 'kelola_kewenangan')} />}
        {bisa(saya, 'lihat_kewenangan') && <Klausul ubah={bisa(saya, 'kelola_klausul')} />}
        {bisa(saya, 'kelola_counterparty') && <DueDiligence />}
        {bisa(saya, 'lihat_kewenangan') && <KebijakanDD ubah={bisa(saya, 'kelola_kebijakan_dd')} />}
        {bisa(saya, 'lihat_kewenangan') && <Kebijakan />}
        {bisa(saya, 'kelola_hari_libur') && <HariLibur />}
      </div>
    </>
  );
}
