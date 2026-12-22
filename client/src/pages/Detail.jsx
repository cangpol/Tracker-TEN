import { useState } from 'react';
import { get, kirim } from '../api.js';
import { Pelaksanaan } from './Fase3.jsx';
import { UnggahBerkas, BandingVersi, Penandatanganan, KlausulSkor } from './Fase2.jsx';
import { FormIsian, useSaya, Ikon, Tingkat, StatusLencana, StatusSla, Tanda, Status, useData, tanggal, waktu, sisaTeks, uang, STATUS_LABEL, KATEGORI_LABEL, TAHAP_LABEL, JENIS_KONTRAK_LABEL } from '../ui.jsx';

const TAHAP_PERSETUJUAN = ['review_legal', 'review_finance', 'persetujuan_direksi'];
const BERISIKO = ['diputus', 'dibatalkan', 'ditolak', 'arsip'];
const BUTUH_ALASAN = ['draft', 'review_legal', 'dibatalkan', 'diputus', 'ditolak'];

const ALUR = [['draft', 'Draft'], ['review_legal', 'Review Legal'], ['review_finance', 'Review Finance'], ['persetujuan_direksi', 'Persetujuan Direksi'], ['menunggu_ttd', 'Menunggu TTD'], ['aktif', 'Aktif']];
const POSISI = { dibatalkan: 0, ditolak: 0, negosiasi_perpanjangan: 5, berakhir: 5, diputus: 5, arsip: 5 };

/** Stepper alur status. Langkah Finance/Direksi yang tidak pernah dilalui ditandai 'dilewati'. */
function Alur({ k }) {
  const sekarang = POSISI[k.status] ?? ALUR.findIndex(([s]) => s === k.status);
  // Tahap dianggap dilalui bila ada di riwayat status ATAU sudah ada keputusan persetujuannya (data impor/demo tidak punya riwayat lengkap).
  const TAHAP_STATUS = { legal: 'review_legal', finance: 'review_finance', direksi: 'persetujuan_direksi' };
  const dilalui = new Set([...k.riwayat_status.map((r) => r.status_baru), ...k.persetujuan.map((p) => TAHAP_STATUS[p.tahap])]);
  return (
    <ol className="langkah" aria-label="Alur status">
      {ALUR.map(([s, label], i) => {
        const kelas = i < sekarang ? (dilalui.has(s) || i === 0 ? 'selesai' : 'lewati') : i === sekarang ? (k.status === s ? 'sekarang' : 'selesai') : '';
        return <li key={s} className={kelas} aria-current={kelas === 'sekarang' ? 'step' : undefined}>{label}{kelas === 'lewati' && <span className="sr"> (tidak tercatat)</span>}</li>;
      })}
    </ol>
  );
}

const hariKe = (t) => Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10));

/** Bar masa kontrak: porsi berjalan + penanda batas notice. */
function Masa({ k }) {
  if (k.progres_masa === null) return null;
  const total = hariKe(k.tanggal_berakhir) - hariKe(k.tanggal_mulai);
  const notice = k.masa_pemberitahuan_hari ? Math.max(0, Math.min(1, (hariKe(k.tanggal_batas_notice) - hariKe(k.tanggal_mulai)) / total)) : null;
  const persen = Math.round(k.progres_masa * 100);
  return (
    <div>
      <div className="masa" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen} aria-label="Masa kontrak yang sudah berjalan">
        <div className="isi-masa" style={{ width: `${persen}%` }} />
        {notice !== null && <span className="penanda" style={{ left: `${notice * 100}%` }}>Batas notice</span>}
      </div>
      <div className="masa-ujung"><span>{tanggal(k.tanggal_mulai)}</span><strong>{persen}% berjalan</strong><span>{tanggal(k.tanggal_berakhir)}</span></div>
    </div>
  );
}

function Info({ k }) {
  const baris = [
    ['Jenis dokumen', k.jenis_dokumen], ['Nomor registrasi', k.nomor_registrasi || 'belum terbit'], ['Entitas', k.entitas_kode || '—'], ['Nomor kontrak', k.nomor_kontrak || '—'], ['Counterparty', k.counterparty_nama],
    ['Divisi', k.divisi_nama], ['PIC', k.pic_nama], ['Tingkat risiko', k.tingkat_risiko],
    ['Tanggal TTD', tanggal(k.tanggal_ttd)], ['Tanggal mulai', tanggal(k.tanggal_mulai)], ['Tanggal berakhir', tanggal(k.tanggal_berakhir)],
    ['Masa pemberitahuan', `${k.masa_pemberitahuan_hari} hari`],
    ['Batas notice', k.masa_pemberitahuan_hari ? tanggal(k.tanggal_batas_notice) : '—'],
    ['Perpanjangan otomatis', k.perpanjangan_otomatis ? 'Ya' : 'Tidak'], ['Siklus perpanjangan', k.siklus_perpanjangan],
    ['Jenis kontrak', JENIS_KONTRAK_LABEL[k.jenis_kontrak]],
    // Kolom nilai hanya dikirim server untuk Legal, Finance, Direksi.
    ...(k.nilai_kontrak !== undefined ? [['Nilai kontrak', k.nilai_kontrak ? uang(k.nilai_kontrak, k.mata_uang) : '—']] : []),
  ];
  return (
    <dl className="info">
      {baris.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
      {k.skema_pembayaran && <div style={{ gridColumn: '1 / -1' }}><dt>Skema pembayaran</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{k.skema_pembayaran}</dd></div>}
      <div style={{ gridColumn: '1 / -1' }}><dt>Ruang lingkup</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{k.ruang_lingkup || '—'}</dd></div>
      {k.catatan && <div style={{ gridColumn: '1 / -1' }}><dt>Catatan</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{k.catatan}</dd></div>}
    </dl>
  );
}

/** Verifikasi ulang MFA (step-up) sebelum aksi persetujuan. */
function VerifikasiMfa({ onSelesai, onGalat }) {
  const [kode, setKode] = useState('');
  const [proses, setProses] = useState(false);
  const cek = async () => {
    setProses(true);
    try { await kirim('POST', '/auth/mfa/verifikasi', { kode }); setKode(''); onSelesai(); }
    catch (err) { onGalat(err.message); } finally { setProses(false); }
  };
  return (
    <div className="tumpuk">
      <label>Kode MFA (verifikasi ulang untuk aksi persetujuan)
        <input value={kode} onChange={(e) => setKode(e.target.value)} inputMode="numeric" maxLength={7} autoComplete="one-time-code" /></label>
      <div><button type="button" className="btn" disabled={proses || !kode} onClick={cek}>Verifikasi</button></div>
    </div>
  );
}

function UbahStatus({ k, selesai }) {
  const [ke, setKe] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const [perluMfa, setPerluMfa] = useState(false);
  const [tanpaKonflik, setTanpaKonflik] = useState(false);
  // Negosiasi -> aktif hanya lewat form perpanjangan (aturan bisnis).
  const pilihan = k.transisi_tersedia;
  if (!pilihan.length) return <p style={{ margin: 0, color: 'var(--muted)' }}>Tidak ada perubahan status yang dapat Anda lakukan pada tahap ini.</p>;

  const simpan = async (e) => {
    e.preventDefault();
    if (BERISIKO.includes(ke) && !confirm(`Ubah status ke "${STATUS_LABEL[ke]}"? Tindakan ini tercatat di riwayat.`)) return;
    setProses(true); setGalat('');
    try { await kirim('POST', `/kontrak/${k.id}/transisi`, { ke, catatan, tanpa_konflik: tanpaKonflik }); setKe(''); setCatatan(''); setTanpaKonflik(false); selesai(); }
    catch (err) { setGalat(err.message); if (err.kode === 'perlu_mfa_ulang') setPerluMfa(true); } finally { setProses(false); }
  };
  const perluPernyataan = k.wajib_pernyataan_konflik && TAHAP_PERSETUJUAN.includes(k.status) && ke && ke !== 'dibatalkan';
  return (
    <form className="tumpuk" onSubmit={simpan}>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {perluMfa && <VerifikasiMfa onSelesai={() => { setPerluMfa(false); setGalat(''); }} onGalat={setGalat} />}
      <label>Ubah status ke
        <select value={ke} onChange={(e) => setKe(e.target.value)} required>
          <option value="">Pilih status…</option>
          {pilihan.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </label>
      <label>Catatan {BUTUH_ALASAN.includes(ke) && k.status !== 'draft' || ke === 'dibatalkan' ? '(wajib)' : '(opsional)'}
        <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={5000} />
      </label>
      {perluPernyataan && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <input type="checkbox" checked={tanpaKonflik} onChange={(e) => setTanpaKonflik(e.target.checked)} style={{ width: 'auto', marginTop: 3 }} />
          <span>Saya menyatakan tidak memiliki konflik kepentingan atas kontrak ini.</span>
        </label>
      )}
      <div><button className="btn utama" disabled={proses || !ke || (perluPernyataan && !tanpaKonflik)}>Simpan status</button></div>
    </form>
  );
}

const STATUS_USULAN = { menunggu: 'Menunggu', disetujui: 'Disetujui', ditolak: 'Ditolak', dibatalkan: 'Dibatalkan' };
const NAMA_TAHAP = { finance: 'Finance', direksi: 'Direksi' };

/** Usulan perpanjangan: tahap berjalan, keputusan, dan aksi bagi penyetuju yang berwenang. */
function Usulan({ k, selesai }) {
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [perluMfa, setPerluMfa] = useState(false);
  if (!k.usulan_perpanjangan.length) return null;
  const jalan = async (path, body) => {
    setProses(true); setGalat('');
    try { await kirim('POST', path, body); setCatatan(''); selesai(); }
    catch (err) { setGalat(err.message); if (err.kode === 'perlu_mfa_ulang') setPerluMfa(true); } finally { setProses(false); }
  };
  return (
    <section className="kartu">
      <h2 style={{ marginBottom: 14 }}>Usulan perpanjangan</h2>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {perluMfa && <VerifikasiMfa onSelesai={() => { setPerluMfa(false); setGalat(''); }} onGalat={setGalat} />}
      <ol className="garis">
        {k.usulan_perpanjangan.map((x) => (
          <li key={x.id}>
            <strong>{tanggal(x.tanggal_berakhir_dasar)} → {tanggal(x.tanggal_berakhir_baru)} · {STATUS_USULAN[x.status]}</strong>
            <div className="sub">{waktu(x.diajukan_pada)} · diajukan {x.pengaju_nama}{x.tahap_sekarang ? ` · menunggu ${NAMA_TAHAP[x.tahap_sekarang]}` : ''}</div>
            {x.persetujuan.map((p, i) => <div key={i} className="sub">{NAMA_TAHAP[p.tahap]}: {p.keputusan === 'setuju' ? 'setuju' : 'tolak'} oleh {p.pemberi_nama}{p.catatan ? ` — ${p.catatan}` : ''}</div>)}
            {x.bisa_putuskan && (
              <div className="tumpuk" style={{ marginTop: 8 }}>
                <label>Catatan (wajib bila menolak)<textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={5000} /></label>
                <div>
                  <button className="btn utama" disabled={proses} onClick={() => jalan(`/usulan-perpanjangan/${x.id}/keputusan`, { keputusan: 'setuju', catatan })}>Setujui</button>{' '}
                  <button className="btn" disabled={proses || !catatan.trim()} onClick={() => jalan(`/usulan-perpanjangan/${x.id}/keputusan`, { keputusan: 'tolak', catatan })}>Tolak</button>
                </div>
              </div>
            )}
            {x.bisa_tarik && <div style={{ marginTop: 8 }}><button className="btn kecil" disabled={proses} onClick={() => confirm('Tarik usulan ini?') && jalan(`/usulan-perpanjangan/${x.id}/tarik`, {})}>Tarik usulan</button></div>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Perpanjang({ k, selesai }) {
  const [perluMfa, setPerluMfa] = useState(false);
  const [baru, setBaru] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const simpan = async (e) => {
    e.preventDefault();
    setProses(true); setGalat('');
    try { await kirim('POST', `/kontrak/${k.id}/perpanjangan`, { tanggal_berakhir_baru: baru, catatan }); setBaru(''); setCatatan(''); selesai(); }
    catch (err) { setGalat(err.message); if (err.kode === 'perlu_mfa_ulang') setPerluMfa(true); } finally { setProses(false); }
  };
  return (
    <form className="tumpuk" onSubmit={simpan}>
      <p className="sub" style={{ margin: 0 }}>Wajib mengunggah dokumen adendum (kategori adendum) lebih dulu. Kontrak bernilai atau berisiko tinggi menunggu persetujuan Finance/Direksi sebelum tanggal berubah.</p>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {perluMfa && <VerifikasiMfa onSelesai={() => { setPerluMfa(false); setGalat(''); }} onGalat={setGalat} />}
      <label>Tanggal berakhir baru<input type="date" value={baru} min={k.tanggal_berakhir} onChange={(e) => setBaru(e.target.value)} required /></label>
      <label>Catatan (opsional)<textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={5000} /></label>
      <div><button className="btn utama" disabled={proses}><Ikon n="ulang" />Ajukan perpanjangan</button></div>
    </form>
  );
}

/** Dokumen: tautan berversi per kategori. File asli tetap di Drive/SharePoint; dibuka lewat server agar tercatat. */
function Dokumen({ k, selesai }) {
  const [f, setF] = useState({ kategori: 'draft', nama: '', lokasi: '' });
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const master = useData(() => get('/master'), []);
  const set = (n) => (e) => setF({ ...f, [n]: e.target.value });

  const tambah = async (e) => {
    e.preventDefault();
    setProses(true); setGalat('');
    try { await kirim('POST', `/kontrak/${k.id}/dokumen`, f); setF({ ...f, nama: '', lokasi: '' }); selesai(); }
    catch (err) { setGalat(err.message); } finally { setProses(false); }
  };
  const arsip = async (d) => {
    if (!confirm(`Arsipkan "${d.nama}" (v${d.versi})? Dokumen tidak lagi bisa dibuka, tetapi jejaknya tetap tersimpan.`)) return;
    setGalat('');
    try { await kirim('DELETE', `/dokumen/${d.id}`); selesai(); } catch (err) { setGalat(err.message); }
  };

  return (
    <section className="kartu" aria-labelledby="h-dok">
      <h2 id="h-dok" style={{ marginBottom: 6 }}>Dokumen</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Berkas asli disimpan di Drive atau SharePoint. Di sini hanya tautan, dengan versi otomatis per kategori.</p>
      {galat && <p className="galat" role="alert" style={{ marginBottom: 12 }}>{galat}</p>}
      {k.dokumen.length === 0 ? <p className="kosong" style={{ padding: 16 }}>{k.bisa_unggah ? 'Belum ada dokumen. Tambahkan tautan di bawah.' : 'Tidak ada dokumen yang dapat Anda lihat.'}</p> : (
        <div className="tabel-bungkus"><table>
          <thead><tr><th>Dokumen</th><th>Kategori</th><th>Versi</th><th>Ditambahkan</th><th><span className="sr">Aksi</span></th></tr></thead>
          <tbody>{k.dokumen.map((d) => (
            <tr key={d.id}>
              <td><strong>{d.nama}</strong></td>
              <td><span className={`lencana ${d.kategori === 'final_ttd' ? 'hijau' : 'netral'}`}>{KATEGORI_LABEL[d.kategori]}</span></td>
              <td>v{d.versi}</td>
              <td>{tanggal(d.diunggah_pada)}<div className="sub">{d.diunggah_nama || '—'}</div></td>
              <td><div className="baris">
                <a className="btn kecil" href={`/api/v1/dokumen/${d.id}/buka`} target="_blank" rel="noopener noreferrer"><Ikon n="luar" />Buka</a>
                {k.bisa_arsip_dokumen && <button className="btn kecil" onClick={() => arsip(d)}>Arsipkan</button>}
              </div></td>
            </tr>))}</tbody></table></div>
      )}
      {k.bisa_unggah && (
        <form className="form" onSubmit={tambah} style={{ marginTop: 16 }}>
          <h3>Tambah tautan dokumen</h3>
          <div className="kelompok">
            <label>Kategori
              <select value={f.kategori} onChange={set('kategori')}>{(master.data?.kategori_dokumen ?? ['draft']).map((x) => <option key={x} value={x}>{KATEGORI_LABEL[x]}</option>)}</select>
            </label>
            <label>Nama dokumen<input value={f.nama} onChange={set('nama')} required maxLength={200} /></label>
            <label className="lebar">Tautan (https)<small>Domain yang diizinkan: {master.data?.domain_tautan?.join(', ') || '…'}</small>
              <input type="url" value={f.lokasi} onChange={set('lokasi')} required placeholder="https://" maxLength={2048} /></label>
          </div>
          <div><button className="btn utama" disabled={proses}><Ikon n="tambah" />{proses ? 'Menyimpan…' : 'Tambah dokumen'}</button></div>
        </form>
      )}
    </section>
  );
}

function Persetujuan({ k }) {
  return (
    <section className="kartu" aria-labelledby="h-setuju">
      <h2 id="h-setuju" style={{ marginBottom: 14 }}>Persetujuan</h2>
      {k.persetujuan.length === 0 ? <p className="kosong" style={{ padding: 16 }}>Belum ada keputusan persetujuan.</p> : (
        <ol className="garis">
          {k.persetujuan.map((p) => (
            <li key={p.id}>
              <strong>Tahap {TAHAP_LABEL[p.tahap]}: <span className={`lencana ${p.keputusan === 'setuju' ? 'hijau' : 'oranye'}`}>{p.keputusan === 'setuju' ? 'Disetujui' : p.keputusan === 'tolak' ? 'Ditolak' : 'Dikembalikan'}</span></strong>
              <div className="sub">{waktu(p.waktu)} · {p.pemberi_nama}{p.dokumen_versi ? ` · naskah draf v${p.dokumen_versi}` : ''}{p.tanpa_konflik ? ' · pernyataan tanpa konflik' : ''}</div>
              {p.catatan && <div>{p.catatan}</div>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const NAMA_PERAN = { legal: 'Legal', finance: 'Finance', direksi: 'Direksi' };

/** Penyetuju yang ditugaskan per tahap, penugasan oleh Legal, dan pernyataan konflik kepentingan. */
function Penyetuju({ k, selesai }) {
  const saya = useSaya();
  const [f, setF] = useState({ tahap: 'finance', pengguna_id: '' });
  const [bukaKonflik, setBukaKonflik] = useState(false);
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const bisaTugaskan = k.calon_penyetuju.length > 0;
  const bisaKonflik = ['legal', 'finance', 'direksi'].includes(saya.peran) && !k.konflik_saya && !['arsip', 'berakhir', 'diputus', 'dibatalkan', 'ditolak'].includes(k.status);
  if (!bisaTugaskan && !k.penugasan.length && !bisaKonflik && !k.konflik_saya) return null;
  const jalan = async (fn) => { setProses(true); setGalat(''); try { await fn(); selesai(); } catch (err) { setGalat(err.message); } finally { setProses(false); } };
  const calon = k.calon_penyetuju.filter((c) => c.peran === f.tahap);
  return (
    <section className="kartu tumpuk" aria-labelledby="h-penyetuju">
      <h2 id="h-penyetuju">Penyetuju ditugaskan</h2>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {k.konflik_saya && <p className="lencana oranye" role="status">Anda menyatakan konflik kepentingan pada kontrak ini.</p>}
      {k.penugasan.length === 0
        ? <p className="sub" style={{ margin: 0 }}>Belum ada penugasan: semua pemegang peran pada tahap berjalan dapat memutuskan.</p>
        : (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {k.penugasan.map((g) => (
              <li key={g.id}>{NAMA_PERAN[g.tahap]}: <strong>{g.pengguna_nama}</strong>
                {bisaTugaskan && <> <button className="btn kecil" disabled={proses} onClick={() => jalan(() => kirim('DELETE', `/penugasan/${g.id}`))}>Cabut</button></>}
              </li>
            ))}
          </ul>
        )}
      {bisaTugaskan && (
        <form className="kelompok" onSubmit={(e) => { e.preventDefault(); jalan(() => kirim('POST', `/kontrak/${k.id}/penugasan`, { tahap: f.tahap, pengguna_id: Number(f.pengguna_id) }).then(() => setF({ ...f, pengguna_id: '' }))); }}>
          <label>Tahap
            <select value={f.tahap} onChange={(e) => setF({ tahap: e.target.value, pengguna_id: '' })}>
              {Object.entries(NAMA_PERAN).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select></label>
          <label>Penyetuju
            <select value={f.pengguna_id} onChange={(e) => setF({ ...f, pengguna_id: e.target.value })} required>
              <option value="">Pilih…</option>
              {calon.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
            </select></label>
          <div><button className="btn" disabled={proses || !f.pengguna_id}>Tugaskan</button></div>
        </form>
      )}
      {bisaKonflik && (bukaKonflik
        ? <FormIsian judul="Nyatakan konflik kepentingan" tombol="Nyatakan" kolom={[{ n: 'catatan', label: 'Jelaskan konflik kepentingan Anda atas kontrak ini (tercatat, Legal diberi tahu)', area: true, wajib: true, maks: 2000 }]}
          onKirim={(v) => kirim('POST', `/kontrak/${k.id}/konflik`, { catatan: v.catatan.trim() }).then(() => selesai())} onTutup={() => setBukaKonflik(false)} />
        : <div><button className="btn kecil" onClick={() => setBukaKonflik(true)}>Nyatakan konflik kepentingan</button></div>)}
    </section>
  );
}

export default function Detail({ id }) {
  const s = useData(() => get(`/kontrak/${id}`), [id]);
  const k = s.data;
  const pantau = k && ['aktif', 'negosiasi_perpanjangan'].includes(k.status);

  return (
    <>
      <p><a href="#/kontrak">← Daftar kontrak</a></p>
      <Status s={s} />
      {k && (
        <>
          <div className="kepala">
            <div>
              <h1>{k.judul}</h1>
              <div className="baris" style={{ marginTop: 8 }}><StatusLencana status={k.status} />{k.tingkat && <Tingkat tingkat={k.tingkat} />}<StatusSla k={k} /></div>
              <Tanda k={k} />
            </div>
            {k.bisa_ubah && <a className="btn" href={`#/kontrak/${k.id}/ubah`}>Ubah data</a>}
          </div>

          {pantau && k.tingkat && (
            <p className={`ringkas ${k.tingkat}`} role="status">
              <Ikon n={k.tingkat === 'merah' ? 'tutup' : k.tingkat === 'hijau' ? 'ok' : 'waspada'} />
              {k.sisa_hari <= 0 ? `Masa berlaku sudah habis (${sisaTeks(k.sisa_hari)}).` : `Sisa masa berlaku ${k.sisa_hari} hari, berakhir ${tanggal(k.tanggal_berakhir)}.`}
              {k.notice_terlewat && ' Batas pemberitahuan sudah lewat.'}
            </p>
          )}

          <div className="tumpuk">
            <section className="kartu"><h2>Alur status</h2><Alur k={k} />{k.progres_masa !== null && <><h2 style={{ margin: '22px 0 0' }}>Masa kontrak</h2><Masa k={k} /></>}</section>
            <section className="kartu"><h2>Informasi</h2><Info k={k} /></section>
            <Dokumen k={k} selesai={s.muatUlang} />
            <UnggahBerkas k={k} selesai={s.muatUlang} />
            <BandingVersi k={k} />
            <Penandatanganan k={k} selesai={s.muatUlang} />
            <KlausulSkor k={k} selesai={s.muatUlang} />
            <Pelaksanaan k={k} selesai={s.muatUlang} />

            <div className="dua" style={{ marginBottom: 0 }}>
              <section className="kartu"><h2 style={{ marginBottom: 14 }}>Progres status</h2><UbahStatus k={k} selesai={s.muatUlang} /></section>
              {k.bisa_perpanjang && !k.usulan_perpanjangan.some((x) => x.status === 'menunggu') && <section className="kartu"><h2 style={{ marginBottom: 14 }}>Perpanjangan</h2><Perpanjang k={k} selesai={s.muatUlang} /></section>}
            </div>

            <Usulan k={k} selesai={s.muatUlang} />
            <Penyetuju k={k} selesai={s.muatUlang} />
            <Persetujuan k={k} />

            <section className="kartu">
              <h2 style={{ marginBottom: 14 }}>Riwayat</h2>
              <ol className="garis">
                {k.riwayat_status.map((r) => (
                  <li key={r.id}>
                    <strong>{r.status_lama ? `${STATUS_LABEL[r.status_lama]} → ` : ''}{STATUS_LABEL[r.status_baru]}</strong>
                    <div className="sub">{waktu(r.waktu)} · {r.pelaku_nama || 'Sistem'}</div>
                    {r.catatan && <div>{r.catatan}</div>}
                  </li>
                ))}
              </ol>
              {k.perpanjangan.length > 0 && (
                <>
                  <h3 style={{ margin: '18px 0 10px' }}>Perpanjangan</h3>
                  <ol className="garis">
                    {k.perpanjangan.map((p) => (
                      <li key={p.id}>
                        <strong>Siklus {p.siklus}: {tanggal(p.tanggal_berakhir_lama)} → {tanggal(p.tanggal_berakhir_baru)}</strong>
                        <div className="sub">{waktu(p.waktu)}</div>
                        {p.catatan && <div>{p.catatan}</div>}
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
