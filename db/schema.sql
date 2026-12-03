CREATE TABLE IF NOT EXISTS fakultas (
  id serial PRIMARY KEY, kode text UNIQUE NOT NULL, nama text NOT NULL,
  jenis text NOT NULL CHECK (jenis IN ('S1','PASCA')), urutan int NOT NULL);
CREATE TABLE IF NOT EXISTS prodi (
  id serial PRIMARY KEY, fakultas_id int NOT NULL REFERENCES fakultas, nama text NOT NULL,
  urutan int NOT NULL, UNIQUE (fakultas_id, nama));
-- jalur S1: kategori reguler/beasiswa. Pascasarjana: periode masuk (kategori reguler, tidak dipakai).
CREATE TABLE IF NOT EXISTS jalur (
  id serial PRIMARY KEY, nama text NOT NULL, jenis text NOT NULL CHECK (jenis IN ('S1','PASCA')),
  kategori text NOT NULL CHECK (kategori IN ('reguler','beasiswa')), UNIQUE (jenis, nama));
CREATE TABLE IF NOT EXISTS tahun (
  tahun int PRIMARY KEY, tanggal_data text NOT NULL DEFAULT '', terbit boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS nilai (
  prodi_id int NOT NULL REFERENCES prodi, tahun int NOT NULL REFERENCES tahun ON DELETE CASCADE,
  jalur_id int NOT NULL REFERENCES jalur, jumlah int NOT NULL CHECK (jumlah >= 0),
  PRIMARY KEY (prodi_id, tahun, jalur_id));
CREATE TABLE IF NOT EXISTS ppg (tahun int PRIMARY KEY, jumlah int NOT NULL CHECK (jumlah >= 0));
CREATE TABLE IF NOT EXISTS versi (id int PRIMARY KEY, nomor bigint NOT NULL);
INSERT INTO versi VALUES (1, 1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS "session" (
  sid varchar PRIMARY KEY, sess json NOT NULL, expire timestamp(6) NOT NULL);
CREATE TABLE IF NOT EXISTS pengguna (
  id serial PRIMARY KEY, username text UNIQUE NOT NULL, password text NOT NULL,
  aktif boolean NOT NULL DEFAULT true, dibuat timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS log (
  id bigserial PRIMARY KEY, waktu timestamptz NOT NULL DEFAULT now(),
  username text NOT NULL, peran text NOT NULL, aksi text NOT NULL, detail text NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS log_waktu ON log (waktu);
-- Riwayat hanya bisa ditambah, tidak bisa diubah atau dihapus.
CREATE OR REPLACE FUNCTION log_kunci() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'log tidak boleh diubah'; END $$;
CREATE OR REPLACE TRIGGER log_kunci BEFORE UPDATE OR DELETE OR TRUNCATE ON log FOR EACH STATEMENT EXECUTE FUNCTION log_kunci();
CREATE TABLE IF NOT EXISTS riwayat (
  id bigserial PRIMARY KEY, waktu timestamptz NOT NULL DEFAULT now(), tahun int NOT NULL,
  prodi_id int NOT NULL, jalur_id int NOT NULL, prodi text NOT NULL, jalur text NOT NULL,
  lama int NOT NULL, baru int NOT NULL);
CREATE INDEX IF NOT EXISTS riwayat_tahun ON riwayat (tahun, waktu);
-- Salin perubahan yang sudah tercatat di log versi sebelumnya (hanya saat riwayat masih kosong).
INSERT INTO riwayat(waktu, tahun, prodi_id, jalur_id, prodi, jalur, lama, baru)
SELECT l.waktu, substring(l.aksi from '\d{4}$')::int, p.id, j.id, p.nama, j.nama, m[3]::int, m[4]::int
FROM log l
CROSS JOIN LATERAL regexp_split_to_table(l.detail, E'\n') AS baris
CROSS JOIN LATERAL regexp_match(baris, '^(.+) / (.+): (\d+) → (\d+)$') AS m
JOIN fakultas f ON f.kode = split_part(l.aksi, ' ', 3)
JOIN prodi p ON p.fakultas_id = f.id AND p.nama = m[1]
JOIN jalur j ON j.jenis = f.jenis AND j.nama = m[2]
WHERE l.aksi LIKE 'Ubah data %' AND NOT EXISTS (SELECT 1 FROM riwayat)
ORDER BY l.id;
