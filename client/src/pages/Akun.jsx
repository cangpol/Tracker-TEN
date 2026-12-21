import { useState } from 'react';
import { get, kirim, kirim as kirimApi } from '../api.js';
import { useSaya, bisa, useData, tanggal } from '../ui.jsx';

function Mfa({ onSelesai }) {
  const saya = useSaya();
  const [rahasia, setRahasia] = useState(null);
  const [kode, setKode] = useState('');
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const siapkan = async () => {
    setGalat(''); setProses(true);
    try { setRahasia(await kirimApi('POST', '/auth/mfa/siapkan')); } catch (e) { setGalat(e.message); } finally { setProses(false); }
  };
  const aktifkan = async (e) => {
    e.preventDefault(); setGalat(''); setProses(true);
    try { onSelesai(await kirimApi('POST', '/auth/mfa/aktifkan', { kode })); setRahasia(null); setKode(''); } catch (err) { setGalat(err.message); } finally { setProses(false); }
  };
  return (
    <section className="kartu tumpuk">
      <h2>Verifikasi dua langkah (MFA)</h2>
      {saya.mfa_aktif && <p className="lencana hijau" role="status">MFA aktif. Perangkat hilang? Minta Admin Sistem lain mereset.</p>}
      {saya.wajib_mfa && <p className="galat" role="alert">Peran Anda wajib memakai MFA. Aktifkan dulu untuk melanjutkan.</p>}
      {galat && <p className="galat" role="alert">{galat}</p>}
      {!saya.mfa_aktif && !rahasia && <div><button className="btn utama" onClick={siapkan} disabled={proses}>Siapkan MFA</button></div>}
      {rahasia && (
        <form className="tumpuk" onSubmit={aktifkan}>
          <p style={{ margin: 0 }}>Di aplikasi autentikator (Google Authenticator, Microsoft Authenticator, 1Password), tambah akun manual dengan kunci berikut, jenis berbasis waktu:</p>
          <code style={{ wordBreak: 'break-all', userSelect: 'all' }}>{rahasia.rahasia}</code>
          <label>Kode 6 digit dari aplikasi<input value={kode} onChange={(e) => setKode(e.target.value)} required inputMode="numeric" maxLength={7} autoComplete="one-time-code" /></label>
          <div><button className="btn utama" disabled={proses}>Aktifkan MFA</button></div>
        </form>
      )}
    </section>
  );
}

/** Delegasi penugasan persetujuan ke rekan seperan selama cuti (maks 30 hari). */
function Delegasi() {
  const saya = useSaya();
  const s = useData(() => get('/delegasi'), []);
  const hari = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const [f, setF] = useState({ kepada_id: '', mulai: hari, sampai: hari, alasan: '' });
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const jalan = async (fn) => { setProses(true); setGalat(''); try { await fn(); s.muatUlang(); } catch (e) { setGalat(e.message); } finally { setProses(false); } };
  return (
    <section className="kartu tumpuk">
      <h2>Delegasi saat tidak di tempat</h2>
      <p className="sub" style={{ margin: 0 }}>Rekan seperan dapat bertindak atas penugasan Anda pada rentang tanggal ini. Aksi tetap tercatat atas nama pelaksana.</p>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {s.data && s.data.data.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {s.data.data.map((d) => (
            <li key={d.id} style={d.dicabut_pada ? { opacity: 0.5 } : undefined}>{d.dari_nama} → {d.kepada_nama}: {tanggal(d.mulai)} s.d. {tanggal(d.sampai)} ({d.alasan}){d.dicabut_pada ? ' · dicabut' : ''}
              {!d.dicabut_pada && d.dari_id === saya.id && <> <button className="btn kecil" disabled={proses} onClick={() => jalan(() => kirim('DELETE', `/delegasi/${d.id}`))}>Cabut</button></>}
            </li>
          ))}
        </ul>
      )}
      <form className="tumpuk" onSubmit={(e) => { e.preventDefault(); jalan(() => kirim('POST', '/delegasi', { ...f, kepada_id: Number(f.kepada_id) })); }}>
        <label>Delegasikan kepada<select value={f.kepada_id} onChange={(e) => setF({ ...f, kepada_id: e.target.value })} required><option value="">Pilih…</option>{s.data?.calon.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}</select></label>
        <label>Mulai<input type="date" min={hari} value={f.mulai} onChange={(e) => setF({ ...f, mulai: e.target.value })} required /></label>
        <label>Sampai<input type="date" min={f.mulai} value={f.sampai} onChange={(e) => setF({ ...f, sampai: e.target.value })} required /></label>
        <label>Alasan<input value={f.alasan} onChange={(e) => setF({ ...f, alasan: e.target.value })} required maxLength={500} /></label>
        <div><button className="btn utama" disabled={proses}>Buat delegasi</button></div>
      </form>
    </section>
  );
}

export default function Akun({ paksa, onSelesai }) {
  const saya = useSaya();
  const [f, setF] = useState({ lama: '', baru: '', ulang: '' });
  const [galat, setGalat] = useState('');
  const [ok, setOk] = useState(false);
  const [proses, setProses] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const simpan = async (e) => {
    e.preventDefault();
    setGalat(''); setOk(false);
    if (f.baru !== f.ulang) return setGalat('Konfirmasi kata sandi baru tidak sama.');
    setProses(true);
    try { onSelesai(await kirim('POST', '/auth/ganti-sandi', { lama: f.lama, baru: f.baru })); setF({ lama: '', baru: '', ulang: '' }); setOk(true); if (paksa) location.hash = '#/'; }
    catch (err) { setGalat(err.message); } finally { setProses(false); }
  };

  if (saya.wajib_mfa && !paksa) return <><div className="kepala"><div><h1>Aktifkan MFA</h1><p>Peran Anda wajib memakai verifikasi dua langkah.</p></div></div><Mfa onSelesai={onSelesai} /></>;
  return (
    <>
      <div className="kepala"><div><h1>{paksa ? 'Buat kata sandi baru' : 'Akun saya'}</h1>
        <p>{paksa ? 'Kata sandi sementara harus diganti sebelum Anda bisa memakai aplikasi.' : 'Kelola kata sandi akun Anda.'}</p></div></div>
      <div className="dua">
        <form className="kartu tumpuk" onSubmit={simpan}>
          <h2>Ganti kata sandi</h2>
          {galat && <p className="galat" role="alert">{galat}</p>}
          {ok && <p className="lencana hijau" role="status">Kata sandi berhasil diganti.</p>}
          <label>Kata sandi saat ini<input type="password" value={f.lama} onChange={set('lama')} required autoComplete="current-password" /></label>
          <label>Kata sandi baru<small>Minimal 12 karakter. Gunakan kalimat sandi yang mudah diingat.</small>
            <input type="password" value={f.baru} onChange={set('baru')} required minLength={12} autoComplete="new-password" /></label>
          <label>Ulangi kata sandi baru<input type="password" value={f.ulang} onChange={set('ulang')} required minLength={12} autoComplete="new-password" /></label>
          <div><button className="btn utama" disabled={proses}>{proses ? 'Menyimpan…' : 'Simpan kata sandi'}</button></div>
        </form>
        <Mfa onSelesai={onSelesai} />
        {bisa(saya, 'buat_delegasi') && <Delegasi />}
        <section className="kartu">
          <h2 style={{ marginBottom: 14 }}>Profil</h2>
          <dl className="info" style={{ gridTemplateColumns: '1fr' }}>
            <div><dt>Nama</dt><dd>{saya.nama}</dd></div>
            <div><dt>Email</dt><dd>{saya.email}</dd></div>
            <div><dt>Peran</dt><dd>{saya.peran_label}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}
