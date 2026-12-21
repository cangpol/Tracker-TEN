// Panel Fase 2 di Detail: unggah berkas, penandatanganan, klausul + skor risiko. Halaman Kepatuhan (UU PDP) di bawah.
import { useState } from 'react';
import { get, kirim } from '../api.js';
import { FormIsian, useSaya, bisa, Ikon, useData, tanggal, waktu, KATEGORI_LABEL } from '../ui.jsx';

const MAKS = 3 * 1024 * 1024;
const kePersen = (n) => (n < 1024 ? `${n} B` : `${Math.round(n / 1024)} KB`);
const bacaBase64 = (file) => new Promise((ok, gagal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => gagal(new Error('Berkas tidak dapat dibaca.'));
  r.readAsDataURL(file);
});

/** Unggah berkas terenkripsi (PDF, DOCX, XLSX, PPTX, PNG, JPEG, teks; maks 3 MB). */
export function UnggahBerkas({ k, selesai }) {
  const [kategori, setKategori] = useState('draft');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  if (!k.bisa_unggah) return null;
  const kirimBerkas = async (e) => {
    e.preventDefault();
    const file = e.target.berkas.files[0];
    if (!file) return;
    if (file.size > MAKS) { setGalat('Berkas terlalu besar (maks 3 MB). Gunakan tautan untuk berkas besar.'); return; }
    setProses(true); setGalat('');
    try {
      await kirim('POST', `/kontrak/${k.id}/berkas`, { kategori, nama: file.name, catatan_versi: catatan, isi_base64: await bacaBase64(file) });
      e.target.reset(); setCatatan(''); selesai();
    } catch (err) { setGalat(err.message); } finally { setProses(false); }
  };
  return (
    <section className="kartu" aria-labelledby="h-unggah">
      <h2 id="h-unggah" style={{ marginBottom: 6 }}>Unggah berkas</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Disimpan terenkripsi, dengan sidik SHA-256 untuk uji keutuhan. PDF berisi JavaScript dan Office bermakro ditolak.</p>
      {galat && <p className="galat" role="alert">{galat}</p>}
      <form className="form" onSubmit={kirimBerkas}>
        <div className="kelompok">
          <label>Kategori<select value={kategori} onChange={(e) => setKategori(e.target.value)}>{Object.entries(KATEGORI_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Berkas<input name="berkas" type="file" required accept=".pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.txt" /></label>
          <label className="lebar">Catatan versi<input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={500} /></label>
        </div>
        <div><button className="btn utama" disabled={proses}><Ikon n="tambah" />{proses ? 'Mengunggah…' : 'Unggah'}</button></div>
      </form>
    </section>
  );
}

/** Pembanding dua versi berkas unggahan (teks dan DOCX). */
export function BandingVersi({ k }) {
  const unggah = k.dokumen.filter((d) => d.sumber === 'unggah');
  const [a, setA] = useState(''); const [b, setB] = useState('');
  const [hasil, setHasil] = useState(null); const [galat, setGalat] = useState('');
  if (unggah.length < 2) return null;
  const banding = async () => { setGalat(''); setHasil(null); try { setHasil(await get(`/dokumen/${a}/banding/${b}`)); } catch (e) { setGalat(e.message); } };
  const opsi = <>{<option value="">Pilih versi…</option>}{unggah.map((d) => <option key={d.id} value={d.id}>{KATEGORI_LABEL[d.kategori]} v{d.versi} · {d.nama} ({kePersen(d.ukuran)})</option>)}</>;
  return (
    <section className="kartu" aria-labelledby="h-banding">
      <h2 id="h-banding" style={{ marginBottom: 10 }}>Bandingkan versi</h2>
      <div className="baris"><select value={a} onChange={(e) => setA(e.target.value)} aria-label="Versi awal">{opsi}</select><select value={b} onChange={(e) => setB(e.target.value)} aria-label="Versi pembanding">{opsi}</select>
        <button className="btn" disabled={!a || !b || a === b} onClick={banding}>Bandingkan</button></div>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {hasil && (hasil.sama_persis ? <p>Isi identik (SHA-256 sama).</p> : hasil.baris
        ? <pre style={{ whiteSpace: 'pre-wrap', marginTop: 12 }}>{hasil.baris.filter((x) => x.t !== 'sama').map((x, i) => <div key={i} style={{ background: x.t === 'tambah' ? 'rgba(0,160,0,.12)' : 'rgba(200,0,0,.12)' }}>{x.t === 'tambah' ? '+ ' : '− '}{x.baris}</div>)}</pre>
        : <p>{hasil.pesan}</p>)}
    </section>
  );
}

const KOSONG_TTD = { metode: 'basah', penandatangan_internal: '', jabatan_internal: '', dasar_kewenangan: '', penandatangan_mitra: '', tanggal_ttd: '', emeterai: 'tidak_perlu' };
/** Data penandatanganan: tampil untuk peran yang boleh membuka dokumen; form hanya untuk Legal. */
export function Penandatanganan({ k, selesai }) {
  const saya = useSaya();
  const [f, setF] = useState(null); const [galat, setGalat] = useState('');
  const bisaCatat = bisa(saya, 'catat_penandatanganan');
  const p = k.penandatanganan;
  if (!p && !(bisaCatat && ['menunggu_ttd', 'aktif', 'negosiasi_perpanjangan'].includes(k.status))) return null;
  const mulai = () => setF({ ...KOSONG_TTD, ...(p ?? {}), tanggal_ttd: String(p?.tanggal_ttd ?? '').slice(0, 10), tanggal_distribusi: String(p?.tanggal_distribusi ?? '').slice(0, 10) });
  const set = (n) => (e) => setF({ ...f, [n]: e.target.value });
  const simpan = async (e) => {
    e.preventDefault(); setGalat('');
    const b = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== null));
    try { await kirim('PUT', `/kontrak/${k.id}/penandatanganan`, b); setF(null); selesai(); } catch (err) { setGalat(err.message); }
  };
  return (
    <section className="kartu" aria-labelledby="h-ttd">
      <h2 id="h-ttd" style={{ marginBottom: 10 }}>Penandatanganan</h2>
      {p ? <dl className="info">{[
        ['Metode', p.metode.replaceAll('_', ' ')], ['Penandatangan internal', `${p.penandatangan_internal}, ${p.jabatan_internal}`], ['Dasar kewenangan', p.dasar_kewenangan],
        ['Pihak mitra', p.penandatangan_mitra], ['Tanggal TTD', tanggal(p.tanggal_ttd)], ['E-meterai', `${p.emeterai.replaceAll('_', ' ')}${p.emeterai_nomor ? ` · ${p.emeterai_nomor}` : ''}`],
        ...(p.penyedia_tte ? [['Penyedia TTE', `${p.penyedia_tte} · ${p.id_transaksi_tte ?? ''}`]] : []),
        ...(p.tanggal_distribusi ? [['Tanggal distribusi', tanggal(p.tanggal_distribusi)]] : []),
        ...(p.lokasi_arsip_asli ? [['Arsip asli', p.lokasi_arsip_asli]] : []),
      ].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl> : <p className="kosong" style={{ padding: 12 }}>Belum dicatat. Wajib sebelum kontrak Aktif.</p>}
      {galat && <p className="galat" role="alert">{galat}</p>}
      {bisaCatat && !f && <button className="btn" style={{ marginTop: 14 }} onClick={mulai}>{p ? 'Ubah' : 'Catat'} penandatanganan</button>}
      {f && (
        <form className="form" onSubmit={simpan}>
          <div className="kelompok">
            <label>Metode<select value={f.metode} onChange={set('metode')}><option value="basah">Basah</option><option value="tte_tersertifikasi">TTE tersertifikasi</option><option value="tte_tidak_tersertifikasi">TTE tidak tersertifikasi</option></select></label>
            <label>Tanggal TTD<input type="date" value={f.tanggal_ttd} onChange={set('tanggal_ttd')} required /></label>
            <label>Penandatangan internal<input value={f.penandatangan_internal} onChange={set('penandatangan_internal')} required maxLength={150} /></label>
            <label>Jabatan<input value={f.jabatan_internal} onChange={set('jabatan_internal')} required /></label>
            <label className="lebar">Dasar kewenangan (mis. nomor SK)<input value={f.dasar_kewenangan} onChange={set('dasar_kewenangan')} required /></label>
            <label>Penandatangan mitra<input value={f.penandatangan_mitra} onChange={set('penandatangan_mitra')} required /></label>
            {f.metode === 'tte_tersertifikasi' && <><label>Penyedia TTE<input value={f.penyedia_tte ?? ''} onChange={set('penyedia_tte')} required /></label><label>ID transaksi TTE<input value={f.id_transaksi_tte ?? ''} onChange={set('id_transaksi_tte')} required /></label></>}
            <label>E-meterai<select value={f.emeterai} onChange={set('emeterai')}><option value="tidak_perlu">Tidak perlu</option><option value="perlu">Perlu</option><option value="sudah">Sudah</option></select></label>
            {f.emeterai === 'sudah' && <label>Nomor e-meterai<input value={f.emeterai_nomor ?? ''} onChange={set('emeterai_nomor')} required /></label>}
            <label>Tanggal distribusi<input type="date" value={f.tanggal_distribusi} onChange={set('tanggal_distribusi')} /></label>
            {f.metode === 'basah' && <label className="lebar">Lokasi arsip asli<input value={f.lokasi_arsip_asli ?? ''} onChange={set('lokasi_arsip_asli')} /></label>}
          </div>
          <div className="baris"><button className="btn utama">Simpan</button><button type="button" className="btn" onClick={() => setF(null)}>Batal</button></div>
        </form>
      )}
    </section>
  );
}

/** Klausul standar + skor risiko (saran). Hanya terlihat oleh Legal/Finance/Direksi. */
export function KlausulSkor({ k, selesai }) {
  const saya = useSaya(); const [galat, setGalat] = useState('');
  const [nilaiKlausul, setNilai] = useState(null); // { c, status }
  if (!k.skor_risiko) return null;
  const bisaNilai = bisa(saya, 'kelola_klausul');
  const s = k.skor_risiko;
  return (
    <section className="kartu" aria-labelledby="h-klausul">
      <h2 id="h-klausul" style={{ marginBottom: 6 }}>Klausul dan skor risiko</h2>
      <p>Skor {s.skor} → saran <strong>{s.saran}</strong> (penilaian akhir tetap di kolom Tingkat risiko).</p>
      {s.faktor.length > 0 && <ul>{s.faktor.map((f) => <li key={f.nama}>{f.nama} (+{f.poin})</li>)}</ul>}
      {galat && <p className="galat" role="alert">{galat}</p>}
      {nilaiKlausul && <FormIsian judul={`${nilaiKlausul.c.kode}: ${nilaiKlausul.status === 'deviasi' ? 'deviasi' : 'klausul tidak ada'}`} onTutup={() => setNilai(null)}
        onKirim={(v) => kirim('PUT', `/kontrak/${k.id}/klausul/${nilaiKlausul.c.klausul_id}`, { status: nilaiKlausul.status, alasan: v.alasan }).then(selesai)}
        kolom={[{ n: 'alasan', label: 'Alasan (wajib)', area: true, wajib: true, maks: 1000 }]} />}
      {k.klausul.length > 0 && <div className="tabel-bungkus"><table>
        <thead><tr><th>Klausul</th><th>Status</th><th><span className="sr">Aksi</span></th></tr></thead>
        <tbody>{k.klausul.map((c) => (
          <tr key={c.klausul_id}><td><strong>{c.kode}</strong> {c.judul}{c.wajib && ' *'}{c.alasan && <div className="sub">{c.alasan}</div>}</td><td>{c.status.replace('_', ' ')}</td>
            <td>{bisaNilai && <div className="baris">{['standar', 'deviasi', 'tidak_ada'].map((st) => <button key={st} className="btn kecil" onClick={() => (st === 'standar' ? kirim('PUT', `/kontrak/${k.id}/klausul/${c.klausul_id}`, { status: st }).then(selesai).catch((e) => setGalat(e.message)) : setNilai({ c, status: st }))}>{st.replace('_', ' ')}</button>)}</div>}</td></tr>))}</tbody></table></div>}
    </section>
  );
}

/** Halaman Kepatuhan (UU PDP): RoPA, hak subjek data, insiden, retensi. */
export function Kepatuhan() {
  const saya = useSaya();
  const d = useData(() => get('/pdp'), []);
  const r = useData(() => get('/pdp/retensi'), []);
  const [galat, setGalat] = useState('');
  const [form, setForm] = useState(null);
  const kelola = bisa(saya, 'kelola_pdp');
  const aksi = (fn) => async () => { setGalat(''); try { await fn(); d.muatUlang?.(); } catch (e) { setGalat(e.message); } };
  if (d.galat) return <p className="galat" role="alert">{d.galat.message}</p>;
  if (!d.data) return <p>Memuat…</p>;
  const tutup = () => { setForm(null); d.muatUlang?.(); };
  return (
    <div className="tumpuk">
      <h1>Kepatuhan data pribadi (UU PDP)</h1>
      {galat && <p className="galat" role="alert">{galat}</p>}
      <section className="kartu"><h2>Insiden data {kelola && <button className="btn kecil" onClick={() => setForm('insiden')}>Catat</button>}</h2>
        {form === 'insiden' && <FormIsian judul="Catat insiden" onTutup={tutup} onKirim={(v) => kirim('POST', '/pdp/insiden', v)} kolom={[{ n: 'ringkasan', label: 'Ringkasan (tanpa data pribadi)', area: true, wajib: true, maks: 1000 }]} />}
        {d.data.insiden.length === 0 ? <p className="kosong">Tidak ada.</p> : <ul>{d.data.insiden.map((i) => <li key={i.id}>{i.ringkasan} · batas lapor {waktu(i.batas_pemberitahuan)} · <strong>{i.status}</strong>
          {kelola && i.status === 'terbuka' && <> <button className="btn kecil" onClick={aksi(() => kirim('PATCH', `/pdp/insiden/${i.id}`, { status: 'dilaporkan' }))}>Tandai dilaporkan</button></>}</li>)}</ul>}</section>
      <section className="kartu"><h2>Permintaan subjek data {kelola && <button className="btn kecil" onClick={() => setForm('permintaan')}>Catat</button>}</h2>
        {form === 'permintaan' && <FormIsian judul="Catat permintaan subjek data" onTutup={tutup} onKirim={(v) => kirim('POST', '/pdp/permintaan', v)} kolom={[{ n: 'jenis', label: 'Jenis', opsi: ['akses', 'koreksi', 'hapus', 'tarik_persetujuan', 'keberatan', 'portabilitas'].map((x) => [x, x.replace('_', ' ')]) }, { n: 'pemohon', label: 'Pemohon', wajib: true, maks: 150 }, { n: 'catatan', label: 'Catatan', area: true, maks: 500 }]} />}
        {d.data.permintaan.length === 0 ? <p className="kosong">Tidak ada.</p> : <ul>{d.data.permintaan.map((p) => <li key={p.id}>{p.jenis} · {p.pemohon} · batas {tanggal(p.batas)} · <strong>{p.status}</strong>
          {kelola && ['baru', 'diproses'].includes(p.status) && <> <button className="btn kecil" onClick={aksi(() => kirim('PATCH', `/pdp/permintaan/${p.id}`, { status: 'selesai' }))}>Selesai</button></>}</li>)}</ul>}</section>
      <section className="kartu"><h2>Register pemrosesan (RoPA)</h2>
        {d.data.ropa.length === 0 ? <p className="kosong">Belum ada.</p> : <ul>{d.data.ropa.map((x) => <li key={x.id}><strong>{x.kegiatan}</strong> · {x.dasar_pemrosesan} · retensi {x.retensi_tahun} th · pemilik {x.pemilik}</li>)}</ul>}</section>
      <section className="kartu"><h2>Retensi ({d.data.retensi_tahun} tahun setelah berakhir)</h2>
        {r.data ? <p>{r.data.siap_ditinjau.length} kontrak siap ditinjau untuk pemusnahan, {r.data.ditahan.length} ditahan legal hold. Sistem tidak menghapus otomatis.</p> : <p>Memuat…</p>}</section>
    </div>
  );
}
