-- Menghapus sinyal dengan menyembunyikannya, bukan membuang datanya.
-- Setelah dijalankan, jangan ubah file ini. Buat 0005_xxx.sql untuk perubahan berikutnya.

-- Sinyal yang dihapus tetap ada di tabel, dengan tanda siapa dan kapan menghapusnya,
-- sehingga masih bisa dikembalikan. Kolom ini tidak dijaga oleh protect_signal_origin,
-- karena catatan aslinya sendiri tidak berubah.
ALTER TABLE signals
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by bigint REFERENCES users (id),
  ADD CONSTRAINT signals_deleted_pair CHECK ((deleted_at IS NULL) = (deleted_by IS NULL));

CREATE INDEX signals_deleted_idx ON signals (deleted_at) WHERE deleted_at IS NOT NULL;

-- Sama dengan 0001, ditambah syarat: sinyal yang dihapus tidak tampil.
CREATE OR REPLACE VIEW signal_feed AS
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
) p ON true
WHERE s.deleted_at IS NULL;
