# Stigmergy Semeru

Website untuk mengumpulkan dan membaca sinyal pasar tim.
Next.js 16, React 19, TypeScript, Tailwind CSS 4, dan PostgreSQL di Neon.

## Menyiapkan database Neon (Linux)

Semua perintah dijalankan dari folder ini. Perlu Node.js 20.12 atau lebih baru (cek dengan `node -v`).

**1. Pasang dependensi**

```bash
npm install
```

**2. Masuk ke Neon dan buat database**

```bash
npx neonctl@9 auth
npx neonctl@9 projects create \
  --name semeru-stigmergy \
  --database stigmergy \
  --region-id aws-ap-southeast-1 \
  --pg-version 17 \
  --set-context \
  --no-secrets
```

Perintah pertama membuka browser untuk login. Perintah kedua membuat project di Singapura. Jalankan sekali saja, karena setiap kali dijalankan akan membuat project baru.

**3. Simpan alamat koneksi ke `.env.local`**

```bash
POOLED=$(npx neonctl@9 connection-string --pooled --ssl verify-full) &&
DIRECT=$(npx neonctl@9 connection-string --ssl verify-full) &&
printf 'DATABASE_URL="%s"\nDATABASE_URL_UNPOOLED="%s"\n' "$POOLED" "$DIRECT" > .env.local &&
chmod 600 .env.local
```

Perintah ini menimpa `.env.local` yang sudah ada. File tersebut berisi password database: jangan dibagikan atau di-commit.

**4. Buat tabel dan isi data acuan**

```bash
npm run db:setup
```

Hasil yang benar: 10 tabel, dengan `sources` berisi 6 baris dan `categories` 7 baris.

**5. Jalankan website**

```bash
npm run db:contoh   # opsional: 5 sinyal contoh
npm run dev
```

Buka http://localhost:3000. Hapus data contoh dengan `npm run db:contoh:hapus`.

### Tanpa CLI

Buat project di https://console.neon.tech (region Singapore, database `stigmergy`), klik **Connect**, lalu salin `.env.example` menjadi `.env.local` dan isi alamat koneksi dengan dan tanpa connection pooling. Lanjutkan dari langkah 4.

## Perintah database

| Perintah | Fungsi |
| --- | --- |
| `npm run db:setup` | Migrasi, data acuan, lalu pemeriksaan. Aman diulang. |
| `npm run db:migrate` | Menjalankan migrasi baru saja |
| `npm run db:seed` | Mengisi sumber dan kategori |
| `npm run db:check` | Menampilkan tabel dan jumlah baris |
| `npm run db:contoh` | Menambah data contoh |
| `npm run db:contoh:hapus` | Menghapus data contoh |

Untuk mengubah skema, tambahkan `db/migrations/0002_nama.sql`, lalu jalankan `npm run db:migrate`. Jangan mengubah migrasi yang sudah dijalankan.

## Isi folder

```text
app/                 Halaman website
components/          Daftar sinyal dan formulir filter
lib/                 Koneksi database dan query
db/migrations/       Struktur database
db/seeds/            Data acuan dan data contoh
scripts/db.mjs       Pelaksana perintah npm run db:*
```

## Tabel

| Tabel | Isi |
| --- | --- |
| `users` | Anggota tim, perannya (admin, member, viewer), dan hash kata sandi |
| `sessions` | Sesi login: hash token cookie dan waktu kedaluwarsa |
| `auth_attempts` | Riwayat percobaan masuk dan lupa kata sandi, untuk batas percobaan |
| `password_resets` | Tautan atur ulang kata sandi (hash token, sekali pakai) |
| `signals` | Catatan asli, sumber, pelanggan, pelapor, waktu |
| `sources`, `categories`, `products` | Data acuan |
| `signal_categories` | Kategori tiap sinyal, otomatis atau koreksi manual |
| `signal_products` | Produk yang terkait dengan sinyal |
| `attachments` | Alamat foto, suara, laporan, dan tautan |
| `collection_runs` | Riwayat pengumpulan otomatis, termasuk yang gagal |
| `schema_migrations` | Migrasi yang sudah dijalankan |

View `signal_feed` menggabungkan semuanya untuk halaman baca.

## Aturan untuk tahap berikutnya

- **Catatan asli terkunci.** Database menolak perubahan pada catatan, sumber, pelanggan, pelapor, dan waktu.
- **Notifikasi sinyal baru.** Halaman yang sedang dibuka memeriksa `/api/sinyal/baru` setiap 15 detik. Jika ada sinyal baru dari rekan, browser membunyikan nada singkat (Web Audio, tanpa berkas suara), menampilkan pemberitahuan, dan memperbarui daftar. Sinyal sendiri tidak dibunyikan. Lonceng di bilah atas menyalakan/mematikan bunyi; browser baru mengizinkan suara setelah halaman diklik sekali.
- **Melihat data lama.** Tombol kalender di samping judul "Bank sinyal" membatasi daftar per tanggal (`/?dari=yyyy-mm-dd&sampai=yyyy-mm-dd`, menurut WIB, berdasarkan waktu sinyal dicatat). Daftar tetap paling banyak 50 sinyal terbaru pada rentang itu; persempit tanggal untuk melihat yang lebih lama.
- **AI (Groq).** Isi `GROQ_API_KEY` di `.env.local` (buat gratis di console.groq.com/keys), lalu jalankan ulang server. Model bawaan `openai/gpt-oss-120b`; ganti lewat `GROQ_MODEL` bila Groq menghentikannya. Paket gratis Groq punya batas permintaan per menit/hari; bila tercapai, aplikasi menampilkan kapan bisa dicoba lagi. Isi sinyal dan file yang dibaca dikirim ke Groq.
  - **Ringkasan AI** di beranda meringkas sinyal yang sedang tampil (mengikuti filter dan tanggal, paling banyak 50) dari seluruh tim. Ringkasan tidak disimpan; nomor sinyal yang dikutip AI diperiksa dan bisa diklik.
  - **Impor dari file** (`/impor`): .xlsx, .csv, .docx, .pdf berisi teks, dan .txt (termasuk ekspor chat WhatsApp), paling besar 4 MB; hanya sekitar 15.000 karakter pertama yang dibaca. AI hanya mengusulkan calon sinyal; pengguna meninjau dan menyimpan yang dicentang. Setiap unggahan tercatat di `collection_runs` (method `upload`), sinyalnya bercatatan `capture_method = 'upload'` dan `external_ref = 'upload:<run>:<urutan>'`, sehingga menekan Simpan dua kali tidak membuat catatan ganda. Catatan yang sama persis dengan sinyal yang sudah ada ditandai "Mungkin sudah ada" dan tidak dicentang.
- **Mengkategorikan sinyal.** Di detail sinyal, klik kartu kategori ("Kategorikan sekarang" atau "Ubah kategori"), centang satu atau beberapa kategori, lalu Simpan. Semua anggota tim boleh. Tombol "Sarankan AI" hanya mencentang usulan; yang menyimpan tetap pengguna. Disimpan di `signal_categories` dengan `method = 'manual'` dan `assigned_by`; `signals.categories_reviewed_by/at` ikut diisi. Tanpa centang = kembali "Belum dikategorikan".
- **Menghapus sinyal = menyembunyikan.** Hanya pencatatnya yang bisa menghapus, dari kartu detail di daftar sinyal. Datanya tetap di tabel `signals` dengan `deleted_at` dan `deleted_by`, dan `signal_feed` tidak menampilkannya. Setelah menghapus, tombol "Batalkan" mengembalikannya. Untuk mengembalikan lewat database: `UPDATE signals SET deleted_at = NULL, deleted_by = NULL WHERE signal_no = 'SIG-…';`
- **Formulir** membuat satu `submission_key` (UUID) saat dibuka dan memakainya lagi saat "coba kembali". Gunakan `ON CONFLICT (submission_key) DO NOTHING`.
- **Integrasi dan unggah laporan** wajib mengisi `external_ref` dengan ID dari sistem asal. Jika laporan tidak punya ID, gunakan hash isi barisnya.
- **Tanpa kategori** otomatis tampil sebagai "Belum dikategorikan" melalui `signal_feed`.
- **Koreksi kategori** mengisi `categories_reviewed_at` dan `categories_reviewed_by`. Pengelompokan otomatis harus melewati sinyal yang sudah dikoreksi.
- **Login.** Akun dibuat di `/daftar` dan masuk di `/masuk`; pendaftaran terbuka karena website ini hanya dipakai divisi Semeru. Semua halaman sinyal wajib masuk, dan pelapor diambil dari akun. Peran (`users.role`) tidak dipakai: semua akun setara.
- **Kata sandi.** Disimpan sebagai hash scrypt; cookie sesi hanya berisi token acak yang hash-nya ada di `sessions`. Ganti kata sandi di `/akun/sandi`, lupa kata sandi di `/lupa-sandi` (tautan berlaku 30 menit, sekali pakai). Setelah kata sandi berubah, semua perangkat lain otomatis keluar.
- **Batas percobaan** (tabel `auth_attempts`): 5 kali salah kata sandi per email dalam 15 menit, 20 per alamat IP; 3 permintaan lupa kata sandi per email per jam, 10 per IP. Batas per IP memakai header `X-Forwarded-For` dari hosting, jadi tidak aktif saat dijalankan lokal.
- **Email.** Belum ada layanan pengirim. Saat `npm run dev`, isi email (termasuk tautan atur ulang) tampil di terminal. Sebelum dipasang di internet, sambungkan layanan email di `lib/mail.ts` dan isi `APP_URL` di `.env.local`.
