-- Batas percobaan login dan atur ulang kata sandi.
-- Setelah dijalankan, jangan ubah file ini. Buat 0004_xxx.sql untuk perubahan berikutnya.

-- Riwayat percobaan, untuk membatasi tebak-tebakan kata sandi dan permintaan email.
-- Baris lebih dari sehari dibersihkan oleh aplikasi.
CREATE TABLE auth_attempts (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action       text NOT NULL CHECK (action IN ('login', 'reset')),
  email        text NOT NULL,
  ip           text,
  success      boolean NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempts_email_idx ON auth_attempts (action, email, attempted_at DESC);
CREATE INDEX auth_attempts_ip_idx    ON auth_attempts (action, ip, attempted_at DESC);
CREATE INDEX auth_attempts_time_idx  ON auth_attempts (attempted_at);

-- Tautan atur ulang kata sandi. Seperti sesi, yang disimpan hanya hash token-nya.
-- Sekali pakai (used_at) dan berlaku singkat (expires_at).
CREATE TABLE password_resets (
  token_hash bytea PRIMARY KEY CHECK (length(token_hash) = 32),
  user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);
