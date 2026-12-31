-- Skema awal Stigmergy (STG-01 s.d. STG-04).
-- Setelah dijalankan, jangan ubah file ini. Buat 0002_xxx.sql untuk perubahan berikutnya.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Anggota tim -------------------------------------------------------------
CREATE TABLE users (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL CHECK (btrim(name) <> ''),
  email      text NOT NULL,
  role       text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member', 'viewer')),
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

-- Data acuan --------------------------------------------------------------
CREATE TABLE sources (
  id         smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code       text NOT NULL UNIQUE,
  name       text NOT NULL,
  sort_order smallint NOT NULL DEFAULT 0,
  is_active  boolean NOT NULL DEFAULT true
);

CREATE TABLE categories (
  id          smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  label       text NOT NULL,
  example     text,
  sort_order  smallint NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true
);

CREATE TABLE products (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku       text UNIQUE,
  name      text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true
);

-- Riwayat pengumpulan otomatis / unggah laporan (STG-02) --------------------
-- Percobaan ulang dibuat sebagai baris baru dengan retry_of menunjuk run yang gagal.
CREATE TABLE collection_runs (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id       smallint NOT NULL REFERENCES sources (id),
  method          text NOT NULL CHECK (method IN ('integration', 'upload')),
  status          text NOT NULL DEFAULT 'running'
                  CHECK (status IN ('running', 'success', 'partial', 'failed')),
  report_name     text,
  report_url      text,
  rows_received   integer NOT NULL DEFAULT 0 CHECK (rows_received >= 0),
  rows_saved      integer NOT NULL DEFAULT 0 CHECK (rows_saved >= 0),
  rows_duplicate  integer NOT NULL DEFAULT 0 CHECK (rows_duplicate >= 0),
  error_message   text,
  retry_of        bigint REFERENCES collection_runs (id),
  started_by      bigint REFERENCES users (id),
  started_at      timestamptz NOT NULL DEFAULT now(),
  finished_at     timestamptz,
  CHECK (status <> 'failed' OR error_message IS NOT NULL)
);
CREATE INDEX collection_runs_status_idx ON collection_runs (status, started_at DESC);

-- Sinyal (STG-01, STG-04) ---------------------------------------------------
CREATE TABLE signals (
  id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  signal_no              text GENERATED ALWAYS AS (
                           'SIG-' || CASE WHEN id < 1000000 THEN lpad(id::text, 6, '0') ELSE id::text END
                         ) STORED UNIQUE,
  source_id              smallint NOT NULL REFERENCES sources (id),
  customer_name          text NOT NULL CHECK (btrim(customer_name) <> ''),
  original_note          text NOT NULL CHECK (btrim(original_note) <> ''),
  capture_method         text NOT NULL DEFAULT 'form'
                         CHECK (capture_method IN ('form', 'integration', 'upload')),
  reporter_id            bigint REFERENCES users (id),
  reporter_name          text NOT NULL CHECK (btrim(reporter_name) <> ''),
  recorded_at            timestamptz NOT NULL DEFAULT now(),
  occurred_at            timestamptz,
  visibility             text NOT NULL DEFAULT 'team' CHECK (visibility IN ('team', 'restricted')),

  -- Pencegah catatan ganda:
  -- submission_key dibuat sekali oleh formulir dan dipakai lagi saat "coba kembali".
  -- external_ref adalah ID baris di sistem / laporan asal.
  submission_key         uuid UNIQUE,
  external_ref           text,
  collection_run_id      bigint REFERENCES collection_runs (id),

  categories_reviewed_by bigint REFERENCES users (id),
  categories_reviewed_at timestamptz,

  UNIQUE (source_id, external_ref),
  CHECK (capture_method <> 'form' OR submission_key IS NOT NULL),
  CHECK (capture_method = 'form' OR external_ref IS NOT NULL)
);
CREATE INDEX signals_recorded_idx ON signals (recorded_at DESC, id DESC);
CREATE INDEX signals_source_idx   ON signals (source_id, recorded_at DESC);
CREATE INDEX signals_reporter_idx ON signals (reporter_id);
CREATE INDEX signals_run_idx      ON signals (collection_run_id);
CREATE INDEX signals_note_trgm    ON signals USING gin (original_note gin_trgm_ops);
CREATE INDEX signals_customer_trgm ON signals USING gin (customer_name gin_trgm_ops);

-- Catatan asli dan asal-usulnya tidak boleh berubah setelah disimpan.
CREATE FUNCTION protect_signal_origin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.source_id, NEW.customer_name, NEW.original_note, NEW.capture_method,
      NEW.reporter_id, NEW.reporter_name, NEW.recorded_at, NEW.occurred_at,
      NEW.submission_key, NEW.external_ref, NEW.collection_run_id)
     IS DISTINCT FROM
     (OLD.source_id, OLD.customer_name, OLD.original_note, OLD.capture_method,
      OLD.reporter_id, OLD.reporter_name, OLD.recorded_at, OLD.occurred_at,
      OLD.submission_key, OLD.external_ref, OLD.collection_run_id)
  THEN
    RAISE EXCEPTION 'Catatan asli sinyal % tidak boleh diubah', OLD.signal_no;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER signals_protect_origin BEFORE UPDATE ON signals
  FOR EACH ROW EXECUTE FUNCTION protect_signal_origin();

-- Kategori (STG-03): satu sinyal boleh punya beberapa kategori ----------------
CREATE TABLE signal_categories (
  signal_id   bigint NOT NULL REFERENCES signals (id) ON DELETE CASCADE,
  category_id smallint NOT NULL REFERENCES categories (id),
  method      text NOT NULL CHECK (method IN ('auto', 'manual')),
  assigned_by bigint REFERENCES users (id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (signal_id, category_id),
  CHECK (method = 'auto' OR assigned_by IS NOT NULL)
);
CREATE INDEX signal_categories_category_idx ON signal_categories (category_id);

CREATE TABLE signal_products (
  signal_id  bigint NOT NULL REFERENCES signals (id) ON DELETE CASCADE,
  product_id bigint NOT NULL REFERENCES products (id),
  PRIMARY KEY (signal_id, product_id)
);
CREATE INDEX signal_products_product_idx ON signal_products (product_id);

-- Berkas disimpan di object storage; database hanya menyimpan alamatnya ---------
CREATE TABLE attachments (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  signal_id   bigint NOT NULL REFERENCES signals (id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('photo', 'audio', 'report', 'link')),
  url         text NOT NULL,
  file_name   text,
  mime_type   text,
  size_bytes  bigint CHECK (size_bytes >= 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attachments_signal_idx ON attachments (signal_id);

-- Tampilan siap baca. Tanpa kategori = "Belum dikategorikan". ------------------
CREATE VIEW signal_feed AS
SELECT
  s.id, s.signal_no, s.customer_name, s.original_note, s.reporter_id, s.reporter_name,
  s.recorded_at, s.visibility, s.capture_method, s.external_ref,
  src.code AS source_code, src.name AS source_name,
  COALESCE(c.codes,  ARRAY['belum-dikategorikan']) AS category_codes,
  COALESCE(c.labels, ARRAY['Belum dikategorikan']) AS category_labels,
  COALESCE(p.names,  ARRAY[]::text[])              AS product_names,
  (SELECT count(*)::int FROM attachments a WHERE a.signal_id = s.id) AS attachment_count
FROM signals s
JOIN sources src ON src.id = s.source_id
LEFT JOIN LATERAL (
  SELECT array_agg(k.code ORDER BY k.sort_order) AS codes,
         array_agg(k.label ORDER BY k.sort_order) AS labels
  FROM signal_categories sc JOIN categories k ON k.id = sc.category_id
  WHERE sc.signal_id = s.id
) c ON true
LEFT JOIN LATERAL (
  SELECT array_agg(pr.name ORDER BY pr.name) AS names
  FROM signal_products sp JOIN products pr ON pr.id = sp.product_id
  WHERE sp.signal_id = s.id
) p ON true;
