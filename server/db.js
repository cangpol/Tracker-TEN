import pg from 'pg';

const { Pool, types } = pg;

// Tanggal dan uang dikembalikan sebagai string agar tidak bergeser zona waktu / kehilangan presisi (ATURAN bagian 4-5).
const DATE = 1082; const NUMERIC = 1700;
const parser = { getTypeParser: (oid, fmt) => (oid === DATE || oid === NUMERIC ? (v) => v : types.getTypeParser(oid, fmt)) };

const bungkus = (jalankan) => ({
  /** Semua baris. */
  q: async (sql, params) => (await jalankan(sql, params)).rows,
  /** Satu baris atau null. */
  satu: async (sql, params) => (await jalankan(sql, params)).rows[0] ?? null,
  /** Hasil mentah (rowCount dll). */
  jalankan,
});

/**
 * Pool PostgreSQL. Di Vercel gunakan URL "pooled" (Neon/Supabase) dan pool kecil per instance.
 * `skema` hanya untuk tes (isolasi per berkas tes).
 */
export function bukaDb({ url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL, skema } = {}) {
  if (!url) throw new Error('DATABASE_URL belum diatur.');
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.DB_POOL_MAX) || (process.env.VERCEL ? 3 : 10),
    idleTimeoutMillis: 10_000,
    types: parser,
    ...(skema ? { options: `-c search_path=${skema}` } : {}),
  });
  pool.on('error', (e) => console.error('pool db:', e.message)); // koneksi idle putus: jangan matikan proses
  const dasar = bungkus((sql, params) => pool.query(sql, params));
  return {
    ...dasar,
    /** Transaksi: `fn` menerima objek {q, satu, jalankan} yang terikat ke satu koneksi. */
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const hasil = await fn(bungkus((sql, params) => c.query(sql, params)));
        await c.query('COMMIT');
        return hasil;
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    tutup: () => pool.end(),
  };
}

const JENIS = "'MoU','PKS','NDA','SPK','kontrak_vendor'";
const STATUS = "'draft','review_legal','review_finance','persetujuan_direksi','menunggu_ttd','aktif','negosiasi_perpanjangan','berakhir','diputus','dibatalkan','arsip'";
const PERAN = "'admin_sistem','legal','pic','finance','direksi','viewer'";

// Migrasi bertahap, hanya ditambah di akhir. Jangan mengubah migrasi yang sudah dijalankan di produksi.
const MIGRASI = [
  {
    id: 1,
    sql: `
CREATE TABLE divisi (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kode text NOT NULL UNIQUE, nama text NOT NULL, aktif boolean NOT NULL DEFAULT true
);
CREATE TABLE pengguna (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nama text NOT NULL, email text NOT NULL UNIQUE, sandi_hash text NOT NULL,
  aktif boolean NOT NULL DEFAULT true,
  peran text NOT NULL DEFAULT 'viewer' CHECK (peran IN (${PERAN})),
  divisi_id integer REFERENCES divisi(id),
  wajib_ganti boolean NOT NULL DEFAULT false,
  demo boolean NOT NULL DEFAULT false,
  terakhir_login timestamptz
);
CREATE TABLE permintaan_peran (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pengguna_id integer NOT NULL REFERENCES pengguna(id),
  peran_lama text, peran_baru text NOT NULL,
  diminta_oleh integer NOT NULL REFERENCES pengguna(id), waktu timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu','disetujui','ditolak')),
  diputuskan_oleh integer REFERENCES pengguna(id), waktu_putus timestamptz
);
CREATE TABLE counterparty (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nama text NOT NULL, nama_normal text NOT NULL UNIQUE
);
CREATE TABLE kontrak (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nomor_kontrak text,
  judul text NOT NULL,
  jenis_dokumen text NOT NULL CHECK (jenis_dokumen IN (${JENIS})),
  ruang_lingkup text,
  counterparty_id integer NOT NULL REFERENCES counterparty(id),
  divisi_id integer NOT NULL REFERENCES divisi(id),
  pic_nama text NOT NULL,
  tanggal_ttd date, tanggal_mulai date, tanggal_berakhir date,
  perpanjangan_otomatis boolean NOT NULL DEFAULT false,
  masa_pemberitahuan_hari integer NOT NULL DEFAULT 0 CHECK (masa_pemberitahuan_hari >= 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN (${STATUS})),
  siklus_perpanjangan integer NOT NULL DEFAULT 0,
  tingkat_risiko text NOT NULL DEFAULT 'sedang' CHECK (tingkat_risiko IN ('rendah','sedang','tinggi')),
  nilai_kontrak numeric(18,2) CHECK (nilai_kontrak IS NULL OR nilai_kontrak >= 0),
  mata_uang char(3) NOT NULL DEFAULT 'IDR',
  jenis_kontrak text NOT NULL DEFAULT 'non_finansial' CHECK (jenis_kontrak IN ('pendapatan','pengeluaran','non_finansial')),
  skema_pembayaran text,
  catatan text,
  dibuat_oleh integer REFERENCES pengguna(id),
  dibuat_pada timestamptz NOT NULL DEFAULT now(), diubah_pada timestamptz NOT NULL DEFAULT now(),
  diarsipkan_pada timestamptz,
  CHECK (tanggal_berakhir IS NULL OR tanggal_mulai IS NULL OR tanggal_berakhir > tanggal_mulai)
);
CREATE UNIQUE INDEX ux_kontrak_nomor ON kontrak(nomor_kontrak) WHERE nomor_kontrak IS NOT NULL;
CREATE INDEX ix_kontrak_status ON kontrak(status);
CREATE INDEX ix_kontrak_berakhir ON kontrak(tanggal_berakhir);
CREATE INDEX ix_kontrak_divisi ON kontrak(divisi_id);
CREATE TABLE dokumen (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id),
  kategori text NOT NULL CHECK (kategori IN ('draft','final_ttd','adendum','laporan','bukti_lain')),
  nama text NOT NULL, lokasi text NOT NULL, versi integer NOT NULL,
  diunggah_oleh integer REFERENCES pengguna(id), diunggah_pada timestamptz NOT NULL DEFAULT now(),
  diarsipkan_pada timestamptz,
  UNIQUE (kontrak_id, kategori, versi)
);
CREATE TABLE riwayat_status (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id),
  status_lama text, status_baru text NOT NULL, pelaku_id integer REFERENCES pengguna(id),
  waktu timestamptz NOT NULL DEFAULT now(), catatan text
);
CREATE TABLE persetujuan (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id),
  tahap text NOT NULL CHECK (tahap IN ('legal','finance','direksi')),
  pemberi_id integer NOT NULL REFERENCES pengguna(id),
  keputusan text NOT NULL CHECK (keputusan IN ('setuju','kembalikan')),
  waktu timestamptz NOT NULL DEFAULT now(), catatan text
);
CREATE TABLE perpanjangan (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id), siklus integer NOT NULL,
  tanggal_berakhir_lama date NOT NULL, tanggal_berakhir_baru date NOT NULL,
  dicatat_oleh integer REFERENCES pengguna(id), waktu timestamptz NOT NULL DEFAULT now(), catatan text
);
CREATE TABLE aturan_reminder (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  acuan text NOT NULL CHECK (acuan IN ('berakhir','notice')),
  hari_sebelum integer NOT NULL CHECK (hari_sebelum > 0),
  peran_penerima text NOT NULL CHECK (peran_penerima IN ('pic','legal','direksi')),
  aktif boolean NOT NULL DEFAULT true
);
CREATE TABLE pengiriman_notifikasi (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id),
  aturan_id integer NOT NULL REFERENCES aturan_reminder(id),
  siklus integer NOT NULL, penerima_id integer NOT NULL REFERENCES pengguna(id),
  kanal text NOT NULL CHECK (kanal IN ('app','email')),
  status text NOT NULL CHECK (status IN ('terkirim','gagal','dilewati')),
  percobaan integer NOT NULL DEFAULT 1, dikirim_pada timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kontrak_id, aturan_id, siklus, penerima_id, kanal)
);
CREATE TABLE notifikasi_app (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  penerima_id integer NOT NULL REFERENCES pengguna(id),
  kontrak_id integer REFERENCES kontrak(id),
  jenis text NOT NULL, pesan text NOT NULL,
  dibaca_pada timestamptz, dibuat_pada timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_notifikasi_penerima ON notifikasi_app(penerima_id, dibaca_pada);
CREATE TABLE audit_log (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  waktu timestamptz NOT NULL DEFAULT now(), pelaku_id integer, ip text,
  aksi text NOT NULL, objek_tabel text, objek_id integer, ringkasan text
);
CREATE INDEX ix_audit_aksi ON audit_log(aksi, id DESC);
CREATE TABLE pengaturan (kunci text PRIMARY KEY, nilai text NOT NULL);
CREATE TABLE sesi (sid text PRIMARY KEY, data jsonb NOT NULL, kedaluwarsa timestamptz NOT NULL);
CREATE INDEX ix_sesi_kedaluwarsa ON sesi(kedaluwarsa);

-- Hanya tambah (ATURAN bagian 4).
CREATE FUNCTION tolak_ubah() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'tabel % hanya boleh ditambah', TG_TABLE_NAME; END $$;
CREATE TRIGGER ro_riwayat_status BEFORE UPDATE OR DELETE ON riwayat_status FOR EACH ROW EXECUTE FUNCTION tolak_ubah();
CREATE TRIGGER ro_persetujuan BEFORE UPDATE OR DELETE ON persetujuan FOR EACH ROW EXECUTE FUNCTION tolak_ubah();
CREATE TRIGGER ro_audit_log BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION tolak_ubah();

INSERT INTO divisi (kode, nama) VALUES ('BD','Business Development'),('OPS','Operasional'),('AKD','Akademik'),('LGL','Legal'),('FIN','Finance');
INSERT INTO pengaturan (kunci, nilai) VALUES
  ('batas_kuning_hari','180'), ('batas_oranye_hari','90'),
  ('ambang_direksi','0'),
  ('domain_tautan_diizinkan','drive.google.com,docs.google.com,onedrive.live.com,sharepoint.com');
INSERT INTO aturan_reminder (acuan, hari_sebelum, peran_penerima) VALUES
  ('berakhir',120,'pic'),
  ('berakhir',60,'pic'),('berakhir',60,'legal'),
  ('berakhir',30,'pic'),('berakhir',30,'legal'),('berakhir',30,'direksi'),
  ('berakhir',7,'pic'),('berakhir',7,'legal'),('berakhir',7,'direksi'),
  ('notice',30,'pic'),('notice',30,'legal'),
  ('notice',7,'pic'),('notice',7,'legal'),('notice',7,'direksi');
`,
  },
  {
    id: 2,
    // Unit bisnis grup: tiap unit punya akun PIC yang hanya melihat kontrak unitnya.
    sql: `INSERT INTO divisi (kode, nama) VALUES ('TTL','Tgn & Tlc'),('UPT','Upitra'),('CRS','Cristore') ON CONFLICT (kode) DO NOTHING;`,
  },
  {
    id: 3,
    // Mesin SLA: hari libur (tanpa hapus, hanya nonaktif) serta target dan pemetaan status sementara sampai alur baru (S4).
    // Kelompok yang tidak ada di sla_target_hari (atasan, konfirmasi_mitra, ttd) tidak bertenggat.
    sql: `
CREATE TABLE hari_libur (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tanggal date NOT NULL UNIQUE, keterangan text NOT NULL, aktif boolean NOT NULL DEFAULT true
);
INSERT INTO pengaturan (kunci, nilai) VALUES
  ('sla_target_hari', '{"seleksi":3,"kajian_persetujuan":5,"brief":2,"cek_kelengkapan":1,"analisis":3,"draf":5,"konfirmasi_draf":3,"negosiasi":5,"finalisasi":3,"persetujuan_final":2,"serah_terima":5}'),
  ('sla_status_kelompok', '{"review_legal":"analisis","review_finance":"kajian_persetujuan","persetujuan_direksi":"kajian_persetujuan","menunggu_ttd":"ttd"}')
ON CONFLICT (kunci) DO NOTHING;`,
  },
  {
    id: 4,
    // MFA TOTP: rahasia tersimpan terenkripsi (AES-GCM, server/mfa.js); mfa_langkah = langkah TOTP terakhir yang dipakai (cegah pemakaian ulang kode).
    sql: `
ALTER TABLE pengguna ADD COLUMN mfa_rahasia text, ADD COLUMN mfa_aktif boolean NOT NULL DEFAULT false, ADD COLUMN mfa_langkah bigint NOT NULL DEFAULT 0;`,
  },
  {
    id: 5,
    // Perpanjangan berjenjang: usulan (tahap Finance/Direksi menurut nilai dan risiko) dan keputusannya (hanya tambah).
    sql: `
CREATE TABLE usulan_perpanjangan (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id),
  tanggal_berakhir_baru date NOT NULL, tanggal_berakhir_dasar date NOT NULL, siklus_dasar integer NOT NULL,
  tahap text[] NOT NULL, tahap_selesai integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu','disetujui','ditolak','dibatalkan')),
  diajukan_oleh integer NOT NULL REFERENCES pengguna(id), diajukan_pada timestamptz NOT NULL DEFAULT now(),
  catatan text, selesai_pada timestamptz
);
CREATE UNIQUE INDEX ux_usulan_perpanjangan_menunggu ON usulan_perpanjangan(kontrak_id) WHERE status = 'menunggu';
CREATE TABLE persetujuan_perpanjangan (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usulan_id integer NOT NULL REFERENCES usulan_perpanjangan(id),
  tahap text NOT NULL CHECK (tahap IN ('finance','direksi')),
  pemberi_id integer NOT NULL REFERENCES pengguna(id),
  keputusan text NOT NULL CHECK (keputusan IN ('setuju','tolak')),
  catatan text, waktu timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER ro_persetujuan_perpanjangan BEFORE UPDATE OR DELETE ON persetujuan_perpanjangan FOR EACH ROW EXECUTE FUNCTION tolak_ubah();
ALTER TABLE perpanjangan ADD COLUMN usulan_id integer REFERENCES usulan_perpanjangan(id);`,
  },
  {
    id: 6,
    // Fase 1: status 'ditolak' dan keputusan 'tolak' pada persetujuan.
    sql: `
ALTER TABLE kontrak DROP CONSTRAINT kontrak_status_check;
ALTER TABLE kontrak ADD CONSTRAINT kontrak_status_check CHECK (status IN (${STATUS}, 'ditolak'));
ALTER TABLE persetujuan DROP CONSTRAINT persetujuan_keputusan_check;
ALTER TABLE persetujuan ADD CONSTRAINT persetujuan_keputusan_check CHECK (keputusan IN ('setuju','kembalikan','tolak'));`,
  },
  {
    id: 7,
    // Matriks kewenangan (DoA): aturan yang MENAMBAH syarat Finance/Direksi menurut jenis dokumen, risiko, dan rentang nilai.
    sql: `
CREATE TABLE kewenangan (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nama text NOT NULL,
  jenis_dokumen text CHECK (jenis_dokumen IS NULL OR jenis_dokumen IN (${JENIS})),
  risiko text CHECK (risiko IS NULL OR risiko IN ('rendah','sedang','tinggi')),
  nilai_min numeric(18,2) NOT NULL DEFAULT 0 CHECK (nilai_min >= 0),
  nilai_maks numeric(18,2),
  wajib_finance boolean NOT NULL DEFAULT false,
  wajib_direksi boolean NOT NULL DEFAULT false,
  aktif boolean NOT NULL DEFAULT true,
  dibuat_oleh integer REFERENCES pengguna(id), dibuat_pada timestamptz NOT NULL DEFAULT now(),
  CHECK (nilai_maks IS NULL OR nilai_maks > nilai_min)
);`,
  },
  {
    id: 8,
    // Penugasan penyetuju per kontrak, delegasi bertanggal, pernyataan konflik kepentingan, dan keterikatan persetujuan pada versi naskah.
    sql: `
CREATE TABLE penugasan (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id),
  tahap text NOT NULL CHECK (tahap IN ('legal','finance','direksi')),
  pengguna_id integer NOT NULL REFERENCES pengguna(id),
  ditugaskan_oleh integer NOT NULL REFERENCES pengguna(id), waktu timestamptz NOT NULL DEFAULT now(),
  dicabut_pada timestamptz, dicabut_oleh integer REFERENCES pengguna(id)
);
CREATE UNIQUE INDEX ux_penugasan_aktif ON penugasan(kontrak_id, tahap, pengguna_id) WHERE dicabut_pada IS NULL;
CREATE TABLE delegasi (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dari_id integer NOT NULL REFERENCES pengguna(id), kepada_id integer NOT NULL REFERENCES pengguna(id),
  mulai date NOT NULL, sampai date NOT NULL, alasan text NOT NULL,
  dibuat_pada timestamptz NOT NULL DEFAULT now(), dicabut_pada timestamptz,
  CHECK (sampai >= mulai), CHECK (dari_id <> kepada_id)
);
CREATE TABLE pernyataan_konflik (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id), pengguna_id integer NOT NULL REFERENCES pengguna(id),
  catatan text NOT NULL, waktu timestamptz NOT NULL DEFAULT now(), UNIQUE (kontrak_id, pengguna_id)
);
CREATE TRIGGER ro_pernyataan_konflik BEFORE UPDATE OR DELETE ON pernyataan_konflik FOR EACH ROW EXECUTE FUNCTION tolak_ubah();
ALTER TABLE persetujuan ADD COLUMN dokumen_id integer REFERENCES dokumen(id), ADD COLUMN dokumen_versi integer, ADD COLUMN tanpa_konflik boolean NOT NULL DEFAULT false;
INSERT INTO pengaturan (kunci, nilai) VALUES ('wajib_pernyataan_konflik', '1') ON CONFLICT (kunci) DO NOTHING;`,
  },
  {
    id: 9,
    // Eskalasi SLA (tingkat 1-3 menurut hari kerja terlambat) dan kedaluwarsa persetujuan. Pencatatan eskalasi menjaga idempotensi job.
    sql: `
CREATE TABLE eskalasi_sla (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id), status text NOT NULL, masuk_pada timestamptz NOT NULL,
  tingkat integer NOT NULL CHECK (tingkat BETWEEN 1 AND 3), waktu timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kontrak_id, status, masuk_pada, tingkat)
);
INSERT INTO pengaturan (kunci, nilai) VALUES ('eskalasi_hari_kerja_terlambat', '1,3,5'), ('persetujuan_kedaluwarsa_hari', '90') ON CONFLICT (kunci) DO NOTHING;`,
  },
  {
    id: 10,
    // Fase 2: multi-entitas dan nomor registrasi tunggal (penghitung per entitas per tahun, aman bersamaan), profil counterparty, due diligence (hanya tambah).
    sql: `
CREATE TABLE entitas (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kode text NOT NULL UNIQUE CHECK (kode ~ '^[A-Z0-9]{2,10}$'), nama text NOT NULL, aktif boolean NOT NULL DEFAULT true
);
INSERT INTO entitas (kode, nama) VALUES ('TEN', 'PT Triputra Edukasi Nusantara');
CREATE TABLE penghitung_registrasi (
  entitas_id integer NOT NULL REFERENCES entitas(id), tahun integer NOT NULL, terakhir integer NOT NULL DEFAULT 0,
  PRIMARY KEY (entitas_id, tahun)
);
ALTER TABLE kontrak ADD COLUMN entitas_id integer REFERENCES entitas(id), ADD COLUMN nomor_registrasi text;
UPDATE kontrak SET entitas_id = (SELECT id FROM entitas WHERE kode = 'TEN');
CREATE UNIQUE INDEX ux_kontrak_registrasi ON kontrak(nomor_registrasi) WHERE nomor_registrasi IS NOT NULL;
ALTER TABLE counterparty
  ADD COLUMN jenis text CHECK (jenis IS NULL OR jenis IN ('sekolah','institusi','vendor','klien','pemerintah')),
  ADD COLUMN npwp text, ADD COLUMN alamat text, ADD COLUMN kontak_nama text, ADD COLUMN kontak_email text, ADD COLUMN kontak_telepon text;
CREATE TABLE due_diligence (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  counterparty_id integer NOT NULL REFERENCES counterparty(id),
  jenis text NOT NULL CHECK (jenis IN ('kyc','sanksi','pep','antisuap','konflik_kepentingan')),
  hasil text NOT NULL CHECK (hasil IN ('lolos','perlu_tinjauan','gagal')),
  tanggal date NOT NULL, berlaku_sampai date NOT NULL CHECK (berlaku_sampai > tanggal),
  catatan text, bukti_lokasi text,
  dicatat_oleh integer NOT NULL REFERENCES pengguna(id), waktu timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_dd_counterparty ON due_diligence(counterparty_id, jenis, id DESC);
CREATE TRIGGER ro_due_diligence BEFORE UPDATE OR DELETE ON due_diligence FOR EACH ROW EXECUTE FUNCTION tolak_ubah();
INSERT INTO pengaturan (kunci, nilai) VALUES ('wajib_due_diligence', '1'), ('due_diligence_jenis_wajib', 'kyc,sanksi') ON CONFLICT (kunci) DO NOTHING;`,
  },
  {
    id: 11,
    // Penandatanganan: siapa, atas dasar kewenangan apa, metode (basah / TTE tersertifikasi), e-meterai, distribusi, lokasi arsip asli. Tiap perubahan disimpan sebagai snapshot.
    sql: `
CREATE TABLE penandatanganan (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL UNIQUE REFERENCES kontrak(id),
  metode text NOT NULL CHECK (metode IN ('basah','tte_tersertifikasi','tte_tidak_tersertifikasi')),
  penandatangan_internal text NOT NULL, jabatan_internal text NOT NULL, dasar_kewenangan text NOT NULL,
  penandatangan_mitra text NOT NULL, jabatan_mitra text,
  penyedia_tte text, id_transaksi_tte text, serial_sertifikat text,
  tanggal_ttd date NOT NULL,
  emeterai text NOT NULL DEFAULT 'tidak_perlu' CHECK (emeterai IN ('tidak_perlu','perlu','sudah')), emeterai_nomor text,
  lokasi_arsip_asli text, tanggal_distribusi date,
  dicatat_oleh integer NOT NULL REFERENCES pengguna(id), diubah_pada timestamptz NOT NULL DEFAULT now(),
  CHECK (metode <> 'tte_tersertifikasi' OR (penyedia_tte IS NOT NULL AND id_transaksi_tte IS NOT NULL)),
  CHECK (emeterai <> 'sudah' OR emeterai_nomor IS NOT NULL)
);
CREATE TABLE penandatanganan_riwayat (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kontrak_id integer NOT NULL REFERENCES kontrak(id), isi jsonb NOT NULL,
  dicatat_oleh integer NOT NULL REFERENCES pengguna(id), waktu timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER ro_penandatanganan_riwayat BEFORE UPDATE OR DELETE ON penandatanganan_riwayat FOR EACH ROW EXECUTE FUNCTION tolak_ubah();
INSERT INTO pengaturan (kunci, nilai) VALUES ('wajib_data_penandatanganan', '1') ON CONFLICT (kunci) DO NOTHING;`,
  },
  {
    id: 12,
    // Unggah berkas: isi terenkripsi di tabel terpisah (AES-256-GCM, server/berkas.js); sidik SHA-256 atas isi asli disimpan di dokumen untuk uji keutuhan.
    sql: `
ALTER TABLE dokumen
  ADD COLUMN sumber text NOT NULL DEFAULT 'tautan' CHECK (sumber IN ('tautan','unggah')),
  ADD COLUMN sha256 text, ADD COLUMN ukuran integer, ADD COLUMN tipe text,
  ADD COLUMN status_pindai text CHECK (status_pindai IS NULL OR status_pindai IN ('bersih','tidak_dipindai')),
  ADD COLUMN catatan_versi text;
CREATE TABLE dokumen_berkas (dokumen_id integer PRIMARY KEY REFERENCES dokumen(id), isi bytea NOT NULL);`,
  },
  {
    id: 13,
    // Register klausul standar + penilaian per kontrak; data pribadi (UU PDP): klasifikasi, RoPA, legal hold, hak subjek data, insiden.
    sql: `
CREATE TABLE klausul (
  id serial PRIMARY KEY, kode text NOT NULL UNIQUE, judul text NOT NULL, teks_standar text NOT NULL,
  wajib boolean NOT NULL DEFAULT false, bobot integer NOT NULL DEFAULT 5 CHECK (bobot BETWEEN 1 AND 10), aktif boolean NOT NULL DEFAULT true);
CREATE TABLE kontrak_klausul (
  kontrak_id integer NOT NULL REFERENCES kontrak(id), klausul_id integer NOT NULL REFERENCES klausul(id),
  status text NOT NULL CHECK (status IN ('standar','deviasi','tidak_ada')), alasan text, dicatat_oleh integer REFERENCES pengguna(id), waktu timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kontrak_id, klausul_id));
ALTER TABLE kontrak
  ADD COLUMN klasifikasi text NOT NULL DEFAULT 'internal' CHECK (klasifikasi IN ('publik','internal','rahasia','sangat_rahasia')),
  ADD COLUMN mengandung_data_pribadi boolean NOT NULL DEFAULT false,
  ADD COLUMN legal_hold boolean NOT NULL DEFAULT false,
  ADD COLUMN legal_hold_alasan text;
CREATE TABLE ropa (
  id serial PRIMARY KEY, kegiatan text NOT NULL, tujuan text NOT NULL, dasar_pemrosesan text NOT NULL, kategori_data text NOT NULL,
  kategori_subjek text NOT NULL, penerima text, retensi_tahun integer NOT NULL CHECK (retensi_tahun BETWEEN 1 AND 50), pemilik text NOT NULL, aktif boolean NOT NULL DEFAULT true, dibuat_pada timestamptz NOT NULL DEFAULT now());
CREATE TABLE permintaan_subjek_data (
  id serial PRIMARY KEY, jenis text NOT NULL CHECK (jenis IN ('akses','koreksi','hapus','tarik_persetujuan','keberatan','portabilitas')),
  pemohon text NOT NULL, kontrak_id integer REFERENCES kontrak(id), diterima date NOT NULL, batas date NOT NULL,
  status text NOT NULL DEFAULT 'baru' CHECK (status IN ('baru','diproses','selesai','ditolak')), catatan text, dicatat_oleh integer REFERENCES pengguna(id), selesai_pada timestamptz);
CREATE TABLE insiden_data (
  id serial PRIMARY KEY, ringkasan text NOT NULL, diketahui timestamptz NOT NULL, batas_pemberitahuan timestamptz NOT NULL,
  dilaporkan_pada timestamptz, status text NOT NULL DEFAULT 'terbuka' CHECK (status IN ('terbuka','dilaporkan','ditutup')), dicatat_oleh integer REFERENCES pengguna(id));
INSERT INTO pengaturan (kunci, nilai) VALUES ('hak_subjek_batas_hari','14') ON CONFLICT (kunci) DO NOTHING;
INSERT INTO pengaturan (kunci, nilai) VALUES ('retensi_kontrak_tahun','10') ON CONFLICT (kunci) DO NOTHING;`,
  },
  {
    id: 14,
    // Segel audit: hash berantai per kelompok baris (tanpa kunci di jalur tulis, jadi tidak ada risiko deadlock). Pelaksanaan pasca-TTE: kewajiban/tonggak dan evaluasi mitra.
    sql: `
CREATE TABLE audit_segel (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, dari_id integer NOT NULL, sampai_id integer NOT NULL, jumlah integer NOT NULL,
  hash_sebelum text NOT NULL, hash text NOT NULL, waktu timestamptz NOT NULL DEFAULT now());
CREATE TRIGGER ro_audit_segel BEFORE UPDATE OR DELETE ON audit_segel FOR EACH ROW EXECUTE FUNCTION tolak_ubah();
CREATE TABLE kewajiban (
  id serial PRIMARY KEY, kontrak_id integer NOT NULL REFERENCES kontrak(id), jenis text NOT NULL CHECK (jenis IN ('kewajiban','tonggak','laporan')),
  deskripsi text NOT NULL, penanggung_jawab_id integer REFERENCES pengguna(id), tanggal_target date NOT NULL,
  selesai_pada timestamptz, selesai_oleh integer REFERENCES pengguna(id), dibuat_oleh integer REFERENCES pengguna(id), dibuat_pada timestamptz NOT NULL DEFAULT now());
CREATE INDEX ix_kewajiban_kontrak ON kewajiban(kontrak_id);
CREATE TABLE evaluasi_mitra (
  id serial PRIMARY KEY, kontrak_id integer NOT NULL REFERENCES kontrak(id), counterparty_id integer NOT NULL REFERENCES counterparty(id),
  periode text NOT NULL, skor integer NOT NULL CHECK (skor BETWEEN 1 AND 5), catatan text, dinilai_oleh integer NOT NULL REFERENCES pengguna(id), waktu timestamptz NOT NULL DEFAULT now());
CREATE TRIGGER ro_evaluasi_mitra BEFORE UPDATE OR DELETE ON evaluasi_mitra FOR EACH ROW EXECUTE FUNCTION tolak_ubah();`,
  },
];

/** Jalankan migrasi yang belum ada. Aman dipanggil bersamaan dari banyak instance (kunci advisory). */
export async function migrasi(db) {
  await db.tx(async (t) => {
    await t.jalankan('SELECT pg_advisory_xact_lock(727001)');
    await t.jalankan('CREATE TABLE IF NOT EXISTS migrasi (id integer PRIMARY KEY, waktu timestamptz NOT NULL DEFAULT now())');
    const sudah = new Set((await t.q('SELECT id FROM migrasi')).map((r) => r.id));
    for (const m of MIGRASI.filter((x) => !sudah.has(x.id))) {
      await t.jalankan(m.sql);
      await t.jalankan('INSERT INTO migrasi (id) VALUES ($1)', [m.id]);
    }
  });
}
