-- DATA CONTOH untuk melihat tampilan. Hapus dengan: npm run db:contoh:hapus
INSERT INTO signals (source_id, customer_name, original_note, capture_method, reporter_name, external_ref, recorded_at)
SELECT s.id, v.customer, v.note, 'upload', 'Data contoh', v.ref, now() - v.ago
FROM (VALUES
  ('sales', 'Kopi Nusantara', 'Pelanggan mulai menjual menu kopitiam dan mencari Kaya Sauce.', 'contoh-1', interval '2 hours'),
  ('crm', 'Kedai Contoh A', 'Pelanggan mengurangi pembelian dan mencari produk lebih murah.', 'contoh-2', interval '5 hours'),
  ('distributor', 'Distributor Contoh B', 'Keberatan dengan harga di marketplace.', 'contoh-3', interval '1 day'),
  ('customer', 'Kedai Contoh C', 'Akan membuka cabang baru dan membutuhkan rasa baru.', 'contoh-4', interval '2 days'),
  ('marketing', 'Catatan lapangan', 'Ada booth minuman baru di dekat stasiun, belum tahu mereknya.', 'contoh-5', interval '3 days')
) AS v (source, customer, note, ref, ago)
JOIN sources s ON s.code = v.source
ON CONFLICT (source_id, external_ref) DO NOTHING;

INSERT INTO signal_categories (signal_id, category_id, method)
SELECT sg.id, k.id, 'auto'
FROM (VALUES
  ('contoh-1', 'cultural-niche'), ('contoh-1', 'product-opportunity'),
  ('contoh-2', 'demand-signal'), ('contoh-2', 'price-sensitivity'),
  ('contoh-3', 'channel-conflict'),
  ('contoh-4', 'expansion-signal'), ('contoh-4', 'product-opportunity')
) AS v (ref, category)
JOIN signals sg ON sg.external_ref = v.ref AND sg.reporter_name = 'Data contoh'
JOIN categories k ON k.code = v.category
ON CONFLICT DO NOTHING;
