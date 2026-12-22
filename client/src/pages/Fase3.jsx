// Fase 3: panel pelaksanaan di Detail, halaman Laporan (manajemen, impor CSV, tinjauan akses, keutuhan audit).
import { useRef, useState } from 'react';
import { get, kirim } from '../api.js';
import { FormIsian, useSaya, bisa, useData, tanggal, STATUS_LABEL } from '../ui.jsx';

/** Kewajiban/tonggak/laporan dan evaluasi mitra untuk kontrak Aktif. */
export function Pelaksanaan({ k, selesai }) {
  const saya = useSaya(); const [galat, setGalat] = useState('');
  const [form, setForm] = useState(null);
  const aktif = ['aktif', 'negosiasi_perpanjangan'].includes(k.status);
  if (!k.kewajiban?.length && !k.evaluasi?.length && !aktif) return null;
  const kelola = bisa(saya, 'kelola_pelaksanaan');
  const jalan = (fn) => async () => { setGalat(''); try { await fn(); selesai(); } catch (e) { setGalat(e.message); } };
  const hari = new Date().toISOString().slice(0, 10);
  return (
    <section className="kartu" aria-labelledby="h-pel">
      <h2 id="h-pel" style={{ marginBottom: 10 }}>Pelaksanaan kontrak</h2>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {k.kewajiban.length === 0 ? <p className="kosong" style={{ padding: 12 }}>Belum ada kewajiban atau tonggak.</p> : (
        <ul>{k.kewajiban.map((w) => {
          const telat = !w.selesai_pada && String(w.tanggal_target).slice(0, 10) < hari;
          return <li key={w.id}><strong>{w.jenis}</strong>: {w.deskripsi} · target {tanggal(w.tanggal_target)} · {w.selesai_pada ? 'selesai' : telat ? 'TERLAMBAT' : 'terbuka'}
            {kelola && !w.selesai_pada && <> <button className="btn kecil" onClick={jalan(() => kirim('POST', `/kewajiban/${w.id}/selesai`))}>Tandai selesai</button></>}</li>;
        })}</ul>)}
      {k.evaluasi?.length > 0 && <><h3>Evaluasi mitra</h3><ul>{k.evaluasi.map((e) => <li key={e.id}>{e.periode}: {e.skor}/5{e.catatan && ` · ${e.catatan}`}</li>)}</ul></>}
      {kelola && aktif && !form && <div className="baris"><button className="btn" onClick={() => setForm('kewajiban')}>Tambah kewajiban</button><button className="btn" onClick={() => setForm('evaluasi')}>Evaluasi mitra</button></div>}
      {form === 'kewajiban' && <FormIsian judul="Tambah kewajiban" onTutup={() => setForm(null)} onKirim={(v) => kirim('POST', `/kontrak/${k.id}/kewajiban`, v).then(selesai)}
        kolom={[{ n: 'jenis', label: 'Jenis', opsi: [['kewajiban', 'Kewajiban'], ['tonggak', 'Tonggak'], ['laporan', 'Laporan']] }, { n: 'tanggal_target', label: 'Tanggal target', tipe: 'date', wajib: true },
          { n: 'deskripsi', label: 'Deskripsi', area: true, wajib: true, maks: 1000 }]} />}
      {form === 'evaluasi' && <FormIsian judul="Evaluasi mitra" onTutup={() => setForm(null)} onKirim={(v) => kirim('POST', `/kontrak/${k.id}/evaluasi`, { ...v, skor: Number(v.skor) }).then(selesai)}
        kolom={[{ n: 'periode', label: 'Periode (mis. 2026 atau 2026-Q1)', wajib: true, maks: 7 }, { n: 'skor', label: 'Skor (1–5)', tipe: 'number', min: 1, max: 5, wajib: true }, { n: 'catatan', label: 'Catatan', area: true, maks: 2000 }]} />}
    </section>
  );
}

const MAKS_XLSX = 1024 * 1024;
const sel = (v) => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10); // tanggal Excel -> YYYY-MM-DD
  const t = String(v);
  return /[",;\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
/** XLSX (lembar pertama) -> teks CSV. Dibaca di browser; validasi tetap di server. Pustaka dimuat hanya saat dipakai. */
async function xlsxKeCsv(berkas) {
  if (berkas.size > MAKS_XLSX) throw new Error('Berkas XLSX terlalu besar (maks 1 MB).');
  const { readSheet } = await import('read-excel-file/universal-single-thread');
  const baris = await readSheet(await berkas.arrayBuffer()).catch(() => { throw new Error('Berkas bukan XLSX yang valid atau rusak.'); });
  if (!baris.length) throw new Error('Lembar pertama kosong.');
  return baris.map((b) => b.map(sel).join(',')).join('\n');
}

const CONTOH = 'judul,jenis_dokumen,counterparty_nama,divisi_kode,pic_nama,nomor_kontrak,tanggal_berakhir\n';

export function Laporan() {
  const saya = useSaya();
  const lap = useData(() => (bisa(saya, 'lihat_laporan') ? get('/laporan/manajemen') : Promise.resolve(null)), []);
  const fileRef = useRef(null); const [csv, setCsv] = useState(CONTOH); const [hasil, setHasil] = useState(null);
  const [akses, setAkses] = useState(null); const [audit, setAudit] = useState(null); const [galat, setGalat] = useState('');
  const coba = (fn) => async () => { setGalat(''); try { await fn(); } catch (e) { setGalat(e.message); } };
  const impor = (simpan) => coba(async () => setHasil(await kirim('POST', '/kontrak/impor', { csv, simpan })));
  const pilihBerkas = coba(async () => { const f = fileRef.current?.files[0]; if (f) { setHasil(null); setCsv(/\.xlsx$/i.test(f.name) ? await xlsxKeCsv(f) : await f.text()); } });
  return (
    <div className="tumpuk">
      <h1>Laporan</h1>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {lap.data && <section className="kartu"><h2>Ringkasan manajemen</h2>
        <p>Kewajiban terlambat: <strong>{lap.data.kewajiban_terlambat}</strong></p>
        <h3>Corong status</h3><ul>{lap.data.corong.map((c) => <li key={c.status}>{STATUS_LABEL[c.status] ?? c.status}: {c.jumlah}</li>)}</ul>
        <h3>Rata-rata lama per tahap persetujuan</h3>{lap.data.lama_tahap.length ? <ul>{lap.data.lama_tahap.map((c) => <li key={c.tahap}>{STATUS_LABEL[c.tahap]}: {c.rata_hari} hari ({c.jumlah}×)</li>)}</ul> : <p className="kosong">Belum ada data.</p>}
        <h3>Per entitas</h3><ul>{lap.data.per_entitas.map((c) => <li key={c.kode}>{c.kode}: {c.jumlah}</li>)}</ul>
        <h3>Mitra teratas</h3><ul>{lap.data.mitra_teratas.map((c) => <li key={c.nama}>{c.nama}: {c.kontrak} kontrak{c.skor_rata != null && ` · skor ${c.skor_rata}`}</li>)}</ul></section>}
      {bisa(saya, 'impor_kontrak') && <section className="kartu"><h2>Impor kontrak (CSV atau XLSX)</h2>
        <p style={{ color: 'var(--muted)' }}>Kolom: judul, jenis_dokumen, counterparty_nama, divisi_kode, pic_nama wajib; nomor_kontrak, tanggal_*, dst. opsional. Nilai kontrak tidak diimpor. Hasil selalu berstatus Draft. Maks 500 baris.</p>
        <input ref={fileRef} type="file" accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={pilihBerkas} aria-label="Berkas CSV atau XLSX" />
        <p className="sub" style={{ margin: 0 }}>XLSX: baris pertama = nama kolom, hanya lembar pertama yang dibaca, maks 1 MB. Isinya diubah menjadi CSV di bawah, lalu bisa diperiksa dan diedit sebelum pratinjau.</p>
        <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={8} style={{ width: '100%', fontFamily: 'monospace' }} aria-label="Isi CSV" />
        <div className="baris"><button className="btn" onClick={impor(false)}>Pratinjau</button><button className="btn utama" onClick={impor(true)}>Impor baris valid</button></div>
        {hasil && <><p>{hasil.simpan ? `Dibuat ${hasil.dibuat} dari ${hasil.total} baris.` : `${hasil.valid} dari ${hasil.total} baris valid.`}</p>
          <ul>{hasil.baris.map((b) => <li key={b.baris}>Baris {b.baris}: {b.ok ? 'valid' : b.galat}</li>)}</ul></>}</section>}
      {bisa(saya, 'lihat_audit') && <section className="kartu"><h2>Keamanan</h2>
        <div className="baris"><button className="btn" onClick={coba(async () => setAudit(await get('/audit-log/verifikasi')))}>Verifikasi keutuhan audit log</button>
          <button className="btn" onClick={coba(async () => setAkses(await get('/laporan/akses')))}>Tinjauan akses pengguna</button></div>
        {audit && <p role="status">{audit.ok ? (audit.segel ? `Utuh: ${audit.baris_disegel} baris dalam ${audit.segel} segel.` : 'Belum ada baris yang disegel (baris disegel setelah berumur 1 menit). Coba lagi sebentar.') : `RUSAK pada segel ${audit.rusak.join(', ')}. Selidiki sekarang.`}{audit.hash_terakhir && <><br /><small>Hash terakhir (simpan salinan di luar sistem): {audit.hash_terakhir}</small></>}</p>}
        {akses && <div className="tabel-bungkus"><table><thead><tr><th>Pengguna</th><th>Peran</th><th>MFA</th><th>Login terakhir</th><th>Perlu ditinjau</th></tr></thead>
          <tbody>{akses.map((r) => <tr key={r.id}><td>{r.nama}<div className="sub">{r.email}</div></td><td>{r.peran}{!r.aktif && ' (nonaktif)'}</td><td>{r.mfa_aktif ? 'ya' : 'tidak'}</td><td>{r.terakhir_login ? tanggal(r.terakhir_login) : '—'}</td><td>{r.perlu_ditinjau.join(', ') || '—'}</td></tr>)}</tbody></table></div>}</section>}
    </div>
  );
}
