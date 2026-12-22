import { get } from '../api.js';
import { Ikon, Tingkat, Tanda, StatusSla, Status, useData, useSaya, bisa, tanggal, sisaTeks, uang, STATUS_LABEL, JENIS_KONTRAK_LABEL } from '../ui.jsx';

// Status yang menunggu keputusan tiap peran penyetuju.
const TAHAP_ANDA = { legal: 'review_legal', finance: 'review_finance', direksi: 'persetujuan_direksi' };
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function Kartu({ n, l, href, peringatan }) {
  return (
    <a className={`kartu angka${peringatan && n > 0 ? ' peringatan' : ''}`} href={href}>
      <span className="n">{n}</span><span className="l">{l}</span>
    </a>
  );
}

/** Panel khusus Legal: satu daftar "perlu tindakan" berurut prioritas, tiap baris disertai alasannya. */
function PanelLegal({ l }) {
  return (
    <section className="kartu" style={{ marginBottom: 20 }} aria-labelledby="h-legal">
      <h2 id="h-legal">Panel Legal: perlu tindakan Anda</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>
        {l.total === 0 ? 'Tidak ada yang menunggu tindakan Legal.' : `${l.total} hal menunggu, berurut prioritas.`}
        {l.dibuat_sendiri_menunggu > 0 && ` ${l.dibuat_sendiri_menunggu} kontrak buatan Anda menunggu Legal lain untuk menyetujui.`}
      </p>
      <div className="grid-3" style={{ marginBottom: 16 }}>
        {l.ringkas.map((r) => (
          <div key={r.kode} className="kartu angka"><span className="n">{r.jumlah}</span><span className="l">{r.label}</span></div>
        ))}
      </div>
      {l.tindakan.length > 0 && (
        <div className="tabel-bungkus">
          <table>
            <thead><tr><th>Kontrak</th><th>Unit</th><th>Perlu tindakan</th><th>Sisa masa berlaku</th><th><span className="sr">Aksi</span></th></tr></thead>
            <tbody>
              {l.tindakan.map((b, i) => (
                <tr key={`${b.kode}-${b.id}-${i}`}>
                  <td><a className="judul" href={`#/kontrak/${b.id}`}>{b.judul}</a><div className="sub">{STATUS_LABEL[b.status]}{b.nomor_registrasi ? ` · ${b.nomor_registrasi}` : ''}</div></td>
                  <td>{b.divisi_nama}</td>
                  <td><span className="lencana netral">{b.alasan}</span><div><StatusSla k={b} /></div></td>
                  <td>{b.sisa_hari === null ? '—' : sisaTeks(b.sisa_hari)}</td>
                  <td><a className="btn kecil utama" href={`#/kontrak/${b.id}`}>Buka</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Antrean persetujuan untuk peran tanpa panel khusus; urutan keterlambatan dari server. */
function MenungguSaya({ antrean }) {
  return (
    <section className="kartu" style={{ marginBottom: 20 }} aria-labelledby="h-saya">
      <h2 id="h-saya">Menunggu saya</h2>
      {antrean.length === 0 ? <p className="kosong">Tidak ada kontrak yang menunggu persetujuan Anda.</p> : (
        <div className="tabel-bungkus">
          <table>
            <thead><tr><th>Kontrak</th><th>Unit</th><th>Tahap dan tenggat</th><th><span className="sr">Aksi</span></th></tr></thead>
            <tbody>
              {antrean.map((k) => (
                <tr key={k.id}>
                  <td><a className="judul" href={`#/kontrak/${k.id}`}>{k.judul}</a><div className="sub">{k.counterparty_nama}{k.nomor_registrasi ? ` · ${k.nomor_registrasi}` : ''}</div></td>
                  <td>{k.divisi_nama}</td>
                  <td>{STATUS_LABEL[k.status]}<div><StatusSla k={k} /></div></td>
                  <td><a className="btn kecil utama" href={`#/kontrak/${k.id}`}>Tinjau</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const RISIKO_LABEL ={ tinggi: 'Risiko tinggi', sedang: 'Risiko sedang', rendah: 'Risiko rendah' };

/** Panel khusus Finance: antrian review dengan nilai, nilai dalam proses, nilai yang segera berakhir. Nilai per mata uang, tidak dijumlah lintas mata uang. */
function PanelFinance({ f }) {
  const Blok = ({ judul, children }) => (
    <div className="kartu" style={{ display: 'flex', flexDirection: 'column', gap: 10, alignContent: 'start' }}>
      <span style={{ fontWeight: 600, color: 'var(--muted)', fontSize: '0.9rem' }}>{judul}</span>
      {children}
    </div>
  );
  const Butir = ({ x }) => (
    <div>
      <div style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 600, fontSize: '1.2rem', whiteSpace: 'nowrap' }}>{uang(x.total, x.mata_uang)}</div>
      <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{JENIS_KONTRAK_LABEL[x.jenis_kontrak]} · {x.jumlah} kontrak{x.status ? ` · ${STATUS_LABEL[x.status]}` : ''}</div>
    </div>
  );
  const Kosong = ({ teks }) => <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{teks}</span>;
  return (
    <section className="kartu" style={{ marginBottom: 20 }} aria-labelledby="h-fin">
      <h2 id="h-fin">Panel Finance</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Kontrak bernilai yang menunggu tinjauan Finance, dan nilai yang masih dalam proses. Dikelompokkan per mata uang.</p>
      <div className="grid-kartu" style={{ marginBottom: 16, alignItems: 'stretch' }}>
        <Blok judul="Menunggu review Finance">
          <div style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '2rem', lineHeight: 1 }}>{f.antrian.length}</div>
          <Kosong teks={f.antrian.length ? 'kontrak bernilai menunggu tinjauan Anda' : 'Tidak ada antrian.'} />
        </Blok>
        <Blok judul="Nilai dalam proses">
          {f.dalam_proses.length === 0 ? <Kosong teks="Tidak ada kontrak bernilai dalam proses." /> : f.dalam_proses.map((x, i) => <Butir key={i} x={x} />)}
        </Blok>
        <Blok judul="Nilai berakhir ≤ 90 hari">
          {f.berakhir_90.length === 0 ? <Kosong teks="Tidak ada kontrak bernilai yang segera berakhir." /> : f.berakhir_90.map((x, i) => <Butir key={i} x={x} />)}
        </Blok>
      </div>
      <h3 style={{ margin: '0 0 8px' }}>Antrian review Finance</h3>
      {f.antrian.length === 0 ? <p className="kosong">Tidak ada kontrak yang menunggu review Finance.</p> : (
        <div className="tabel-bungkus">
          <table>
            <thead><tr><th>Kontrak</th><th>Unit</th><th>Nilai</th><th>Risiko</th><th>Menunggu</th><th><span className="sr">Aksi</span></th></tr></thead>
            <tbody>
              {f.antrian.map((k) => (
                <tr key={k.id}>
                  <td><a className="judul" href={`#/kontrak/${k.id}`}>{k.judul}</a><div className="sub">{k.counterparty_nama} · {JENIS_KONTRAK_LABEL[k.jenis_kontrak]}{k.nomor_registrasi ? ` · ${k.nomor_registrasi}` : ''}</div></td>
                  <td>{k.divisi_nama}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{uang(k.nilai_kontrak, k.mata_uang)}</td>
                  <td>{RISIKO_LABEL[k.tingkat_risiko] ?? k.tingkat_risiko}</td>
                  <td>{k.menunggu_hari === 0 ? 'Hari ini' : `${k.menunggu_hari} hari`}<div><StatusSla k={k} /></div></td>
                  <td><a className="btn kecil utama" href={`#/kontrak/${k.id}`}>Tinjau</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Dashboard() {
  const saya = useSaya();
  const s = useData(() => get('/dashboard'), []);
  const d = s.data;
  const radarJumlah = (id) => d?.radar.find((r) => r.id === id)?.jumlah ?? 0;
  const segera = d ? radarJumlah('lewat') + radarJumlah('30') : 0;

  return (
    <>
      <Status s={s} />
      {d && (
        <>
          <section className="hero" aria-labelledby="h-hero">
            <div>
              <h1 id="h-hero">
                {d.kartu.menunggu_anda > 0
                  ? `${d.kartu.menunggu_anda} kontrak menunggu persetujuan Anda`
                  : segera + d.kartu.notice_terlewat + d.kartu.perlu_konfirmasi_auto_renew === 0
                    ? 'Semua kerja sama terpantau aman'
                    : `${segera} kontrak berakhir dalam 30 hari atau sudah lewat`}
              </h1>
              <p>Urus yang paling mendesak lebih dulu. Klik angka untuk melihat daftarnya.</p>
              <div className="chips">
                {TAHAP_ANDA[saya.peran] && (
                  <a className="chip" href={`#/kontrak?status=${TAHAP_ANDA[saya.peran]}`}><b>{d.kartu.menunggu_anda}</b><span>Menunggu persetujuan Anda</span></a>
                )}
                <a className="chip" href="#/kontrak?rentang=30"><b>{radarJumlah('30')}</b><span>Berakhir 1–30 hari</span></a>
                <a className="chip" href="#/kontrak?perlu=notice"><b>{d.kartu.notice_terlewat}</b><span>Notice terlewat</span></a>
                <a className="chip" href="#/kontrak?perlu=auto_renew"><b>{d.kartu.perlu_konfirmasi_auto_renew}</b><span>Konfirmasi auto-renew</span></a>
              </div>
            </div>
            {bisa(saya, 'tambah_kontrak') && <a className="btn utama" href="#/kontrak/baru"><Ikon n="tambah" />Tambah kontrak</a>}
          </section>

          <div className="grid-kartu">
            <Kartu n={d.kartu.total} l="Total kontrak" href="#/kontrak" />
            <Kartu n={d.kartu.aktif} l="Aktif" href="#/kontrak?status=aktif" />
            <Kartu n={d.kartu.segera_berakhir} l="Segera berakhir (≤ 90 hari)" href="#/kontrak?tingkat=oranye" peringatan />
            <Kartu n={d.kartu.berakhir} l="Berakhir" href="#/kontrak?status=berakhir" />
            <Kartu n={d.kartu.dalam_proses} l="Dalam proses persetujuan" href="#/kontrak?status=draft" />
          </div>

          {d.nilai_aktif && d.nilai_aktif.length > 0 && (
            <section className="kartu" style={{ marginBottom: 20 }} aria-labelledby="h-nilai">
              <h2 id="h-nilai">Nilai kontrak aktif</h2>
              <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Dikelompokkan per mata uang, tidak dijumlahkan lintas mata uang. Hanya terlihat oleh Legal, Finance, dan Direksi.</p>
              <div className="grid-kartu" style={{ marginBottom: 0 }}>
                {d.nilai_aktif.map((x) => (
                  <div key={`${x.mata_uang}${x.jenis_kontrak}`} className="kartu angka">
                    <span className="n" style={{ fontSize: '1.35rem' }}>{uang(x.total, x.mata_uang)}</span>
                    <span className="l">{JENIS_KONTRAK_LABEL[x.jenis_kontrak]} · {x.mata_uang} · {x.jumlah} kontrak</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {d.legal && <PanelLegal l={d.legal} />}
          {d.finance && <PanelFinance f={d.finance} />}
          {d.menunggu_saya && <MenungguSaya antrean={d.menunggu_saya} />}

          <section className="kartu" style={{ marginBottom: 20 }} aria-labelledby="h-radar">
            <h2 id="h-radar">Radar masa berlaku</h2>
            <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Kontrak berjalan (aktif dan negosiasi perpanjangan) dikelompokkan menurut sisa hari. Klik untuk memfilter.</p>
            <div className="radar">
              {d.radar.map((r) => (
                <a key={r.id} className={r.tingkat} href={`#/kontrak?rentang=${r.id}`}>
                  <span className="n">{r.jumlah}</span>
                  <span className="l">{r.label}</span>
                  <span className="tb" aria-hidden="true"><span style={{ width: `${(r.jumlah / Math.max(1, d.radar.reduce((a, x) => a + x.jumlah, 0))) * 100}%` }} /></span>
                </a>
              ))}
            </div>
          </section>

          <section className="kartu" style={{ marginBottom: 20 }} aria-labelledby="h-prioritas">
            <h2 id="h-prioritas">Prioritas: paling dekat berakhir</h2>
            {d.prioritas.length === 0 ? (
              <p className="kosong">Tidak ada kontrak yang perlu tindakan segera.</p>
            ) : (
              <div className="tabel-bungkus">
                <table>
                  <thead><tr><th>Kontrak</th><th>PIC</th><th>Berakhir</th><th>Sisa</th><th>Tingkat</th><th><span className="sr">Aksi</span></th></tr></thead>
                  <tbody>
                    {d.prioritas.map((k) => (
                      <tr key={k.id}>
                        <td>
                          <a className="judul" href={`#/kontrak/${k.id}`}>{k.judul}</a>
                          <div className="sub">{k.counterparty_nama}{k.nomor_registrasi ? ` · ${k.nomor_registrasi}` : ''}</div>
                          <Tanda k={k} />
                        </td>
                        <td>{k.pic_nama}<div className="sub">{k.divisi_nama}</div></td>
                        <td>{tanggal(k.tanggal_berakhir)}<div className="sub">Notice: {k.masa_pemberitahuan_hari ? tanggal(k.tanggal_batas_notice) : '—'}</div></td>
                        <td><strong>{sisaTeks(k.sisa_hari)}</strong></td>
                        <td><Tingkat tingkat={k.tingkat} /></td>
                        <td>
                          <div className="baris">
                            {k.dokumen_final_id && (
                              <a className="btn kecil" href={`/api/v1/dokumen/${k.dokumen_final_id}/buka`} target="_blank" rel="noopener noreferrer"><Ikon n="luar" />Buka dokumen</a>
                            )}
                            <a className={`btn kecil${bisa(saya, 'catat_perpanjangan') || saya.peran === 'pic' ? ' utama' : ''}`} href={`#/kontrak/${k.id}`}>
                              {bisa(saya, 'catat_perpanjangan') || saya.peran === 'pic' ? 'Ajukan perpanjangan' : 'Lihat detail'}
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="kartu" style={{ marginBottom: 20 }} aria-labelledby="h-bulan">
            <h2 id="h-bulan">Kontrak berakhir per bulan (12 bulan ke depan)</h2>
            <Batang data={d.berakhir_per_bulan} />
          </section>

          <div className="tiga">
            <Distribusi id="h-status" judul="Komposisi status" baris={d.per_status.map((x) => [STATUS_LABEL[x.status] ?? x.status, x.jumlah])} />
            <Distribusi id="h-divisi" judul="Kontrak berjalan per unit" baris={d.per_divisi.map((x) => [x.divisi, x.jumlah])} />
            <Distribusi id="h-risiko" judul="Kontrak berjalan per tingkat risiko" baris={d.per_risiko.map((x) => [x.risiko[0].toUpperCase() + x.risiko.slice(1), x.jumlah])} />
          </div>
        </>
      )}
    </>
  );
}

function Distribusi({ id, judul, baris }) {
  const maks = Math.max(1, ...baris.map((b) => b[1]));
  return (
    <section className="kartu" aria-labelledby={id}>
      <h2 id={id}>{judul}</h2>
      {baris.length === 0 ? <p className="kosong">Belum ada data.</p> : (
        <ul className="dist">
          {baris.map(([nama, n]) => (
            <li key={nama}>
              <span>{nama}</span><strong>{n}</strong>
              <div className="rel" aria-hidden="true"><span style={{ width: `${(n / maks) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Batang({ data }) {
  const maks = Math.max(1, ...data.map((b) => b.jumlah));
  return (
    <div className="batang" role="img" aria-label={data.map((b) => `${BULAN[+b.bulan.slice(5) - 1]} ${b.bulan.slice(0, 4)}: ${b.jumlah}`).join(', ')}>
      {data.map((b) => (
        <div key={b.bulan} aria-hidden="true">
          <div className="t" style={{ height: `${(b.jumlah / maks) * 100}%`, visibility: b.jumlah ? 'visible' : 'hidden' }} />
          <b>{b.jumlah}</b>
          <span>{BULAN[+b.bulan.slice(5) - 1]}</span>
        </div>
      ))}
    </div>
  );
}
