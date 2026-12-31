-- Login dan registrasi.
-- Setelah dijalankan, jangan ubah file ini. Buat 0003_xxx.sql untuk perubahan berikutnya.

-- Hash kata sandi (scrypt). NULL = akun belum bisa login dengan kata sandi.
ALTER TABLE users ADD COLUMN password_hash text;

-- Sesi login. Cookie berisi token acak; yang disimpan di sini hanya hash SHA-256-nya,
-- jadi isi tabel ini tidak bisa dipakai untuk masuk.
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY CHECK (length(token_hash) = 32),
  user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CHECK (expires_at > created_at)
);
CREATE INDEX sessions_user_idx    ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);
