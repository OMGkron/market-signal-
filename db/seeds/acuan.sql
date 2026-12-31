-- Sumber dan kategori dari modul. Aman dijalankan berulang kali.
INSERT INTO sources (code, name, sort_order) VALUES
  ('sales', 'Sales', 1),
  ('crm', 'CRM', 2),
  ('marketplace', 'Marketplace', 3),
  ('distributor', 'Distributor', 4),
  ('customer', 'Customer', 5),
  ('marketing', 'Marketing', 6)
ON CONFLICT (code) DO NOTHING;

INSERT INTO categories (code, name, label, example, sort_order) VALUES
  ('demand-signal', 'Demand Signal', 'Permintaan', 'Pelanggan mengurangi pembelian', 1),
  ('price-sensitivity', 'Price Sensitivity', 'Harga', 'Mencari produk lebih murah', 2),
  ('cultural-niche', 'Cultural Niche', 'Tren budaya', 'Mulai menjual menu kopitiam', 3),
  ('product-opportunity', 'Product Opportunity', 'Kebutuhan produk', 'Membutuhkan rasa baru', 4),
  ('expansion-signal', 'Expansion Signal', 'Ekspansi', 'Membuka cabang baru', 5),
  ('competitive-signal', 'Competitive Signal', 'Persaingan', 'Beralih ke kompetitor', 6),
  ('channel-conflict', 'Channel Conflict', 'Konflik kanal', 'Keberatan harga marketplace', 7)
ON CONFLICT (code) DO NOTHING;
