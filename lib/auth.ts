import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { db } from "./db";

// Peran (kolom users.role) sengaja tidak dipakai: semua akun divisi Semeru setara.
export type User = { id: string; name: string; email: string };

const COOKIE = "stg_sesi";
const SESSION_DAYS = 30;
const RESET_MINUTES = 30;

// ---- Kata sandi (scrypt bawaan Node) ----------------------------------------------

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } satisfies ScryptOptions;
const KEYLEN = 64;

function derive(password: string, salt: Buffer, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, KEYLEN, opts, (err, key) => (err ? reject(err) : resolve(key))));
}

/** Format: scrypt$N$r$p$salt$hash (base64). Parameter ikut disimpan agar bisa dinaikkan nanti. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, SCRYPT);
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64"), key.toString("base64")].join("$");
}

async function verifyPassword(password: string, stored: string) {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const key = await derive(password, Buffer.from(salt, "base64"), { N: Number(n), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// Dipakai saat email tidak ditemukan, agar waktu jawabnya sama dengan salah kata sandi.
let dummyHash: Promise<string> | undefined;
const burnTime = async (password: string) => verifyPassword(password, await (dummyHash ??= hashPassword("kata-sandi-palsu")));

const digest = (token: string) => createHash("sha256").update(token).digest();

// ---- Akun ---------------------------------------------------------------------

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Membuat akun baru. Mengembalikan null jika email sudah terdaftar. */
export async function createUser(name: string, email: string, password: string): Promise<User | null> {
  const { rows } = await db().query<User>(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT ((lower(email))) DO NOTHING
     RETURNING id::text, name, email`,
    [name, normalizeEmail(email), await hashPassword(password)],
  );
  return rows[0] ?? null;
}

/** Mencocokkan email dan kata sandi. Akun nonaktif atau tanpa kata sandi tidak bisa masuk. */
export async function checkCredentials(email: string, password: string): Promise<User | null> {
  const { rows } = await db().query<User & { password_hash: string | null }>(
    "SELECT id::text, name, email, password_hash FROM users WHERE lower(email) = $1 AND is_active",
    [normalizeEmail(email)],
  );
  const row = rows[0];
  if (!row?.password_hash) {
    await burnTime(password);
    return null;
  }
  if (!(await verifyPassword(password, row.password_hash))) return null;
  return { id: row.id, name: row.name, email: row.email };
}

/** Memeriksa kata sandi akun yang sedang masuk (untuk ganti kata sandi). */
export async function checkOwnPassword(userId: string, password: string) {
  const { rows } = await db().query<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id = $1", [userId]);
  const stored = rows[0]?.password_hash;
  if (!stored) return burnTime(password).then(() => false);
  return verifyPassword(password, stored);
}

/** Mengganti kata sandi dan mengakhiri semua sesi akun itu di semua perangkat. */
export async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE users SET password_hash = $2 WHERE id = $1", [userId, hash]);
    await client.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    await client.query("UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL", [userId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// ---- Batas percobaan ------------------------------------------------------------

type Action = "login" | "reset";

// login: 5 kali salah per email dalam 15 menit (dihitung sejak terakhir berhasil), 20 per IP.
// reset: 3 permintaan email per alamat dalam 1 jam, 10 per IP.
const RULES: Record<Action, { minutes: number; perEmail: number; perIp: number }> = {
  login: { minutes: 15, perEmail: 5, perIp: 20 },
  reset: { minutes: 60, perEmail: 3, perIp: 10 },
};

/** Alamat IP pengirim, dari header proxy. Bisa kosong saat dijalankan lokal. */
export async function clientIp() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim();
  return ip ? ip.slice(0, 64) : null;
}

/** Menit yang harus ditunggu sebelum boleh mencoba lagi; 0 berarti boleh. */
export async function waitMinutes(action: Action, email: string, ip: string | null) {
  const rule = RULES[action];
  // Untuk login hanya percobaan gagal yang dihitung; untuk reset semua permintaan.
  const counted = action === "login" ? "AND NOT success" : "";
  const sinceSuccess = action === "login"
    ? `AND attempted_at > COALESCE((SELECT max(attempted_at) FROM auth_attempts
         WHERE action = 'login' AND email = $2 AND success), '-infinity')`
    : "";
  const { rows } = await db().query<{ wait: number | null }>(
    `WITH w AS (SELECT now() - make_interval(mins => $3) AS since),
     by_email AS (
       SELECT attempted_at FROM auth_attempts, w
       WHERE action = $1 AND email = $2 AND attempted_at > w.since ${counted} ${sinceSuccess}
       ORDER BY attempted_at DESC LIMIT $4
     ),
     by_ip AS (
       SELECT attempted_at FROM auth_attempts, w
       WHERE $6::text IS NOT NULL AND action = $1 AND ip = $6 AND attempted_at > w.since ${counted}
       ORDER BY attempted_at DESC LIMIT $5
     )
     SELECT ceil(extract(epoch FROM (GREATEST(
       CASE WHEN (SELECT count(*) FROM by_email) >= $4 THEN (SELECT min(attempted_at) FROM by_email) END,
       CASE WHEN (SELECT count(*) FROM by_ip)    >= $5 THEN (SELECT min(attempted_at) FROM by_ip)    END
     ) + make_interval(mins => $3) - now())) / 60)::int AS wait`,
    [action, email, rule.minutes, rule.perEmail, rule.perIp, ip],
  );
  return Math.max(rows[0]?.wait ?? 0, 0);
}

export async function recordAttempt(action: Action, email: string, ip: string | null, success: boolean) {
  await db().query("INSERT INTO auth_attempts (action, email, ip, success) VALUES ($1, $2, $3, $4)", [action, email, ip, success]);
  // Riwayat lama tidak diperlukan lagi.
  if (Math.random() < 0.05) await db().query("DELETE FROM auth_attempts WHERE attempted_at < now() - interval '1 day'");
}

// ---- Atur ulang kata sandi --------------------------------------------------------

/**
 * Membuat tautan atur ulang untuk email itu. Mengembalikan null jika tidak ada akun aktif;
 * pemanggil tetap menampilkan pesan yang sama agar tidak membocorkan email terdaftar.
 */
export async function createResetToken(email: string) {
  const { rows } = await db().query<{ id: string; name: string }>(
    "SELECT id::text, name FROM users WHERE lower(email) = $1 AND is_active", [normalizeEmail(email)],
  );
  const user = rows[0];
  if (!user) return null;
  const token = randomBytes(32).toString("base64url");
  await db().query(
    "INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))",
    [digest(token), user.id, RESET_MINUTES],
  );
  await db().query("DELETE FROM password_resets WHERE expires_at < now() - interval '1 day'");
  return { token, name: user.name, minutes: RESET_MINUTES };
}

/** Pemilik tautan atur ulang yang masih berlaku, atau null. */
export async function findResetToken(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const { rows } = await db().query<{ user_id: string; email: string }>(
    `SELECT r.user_id::text, u.email FROM password_resets r JOIN users u ON u.id = r.user_id
     WHERE r.token_hash = $1 AND r.used_at IS NULL AND r.expires_at > now() AND u.is_active`,
    [digest(token)],
  );
  return rows[0] ? { userId: rows[0].user_id, email: rows[0].email } : null;
}

/** Memakai tautan (sekali saja) untuk mengganti kata sandi. Mengembalikan id akun, atau null. */
export async function redeemResetToken(token: string, password: string) {
  const owner = await findResetToken(token);
  if (!owner) return null;
  const { rowCount } = await db().query(
    "UPDATE password_resets SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()",
    [digest(token)],
  );
  if (rowCount !== 1) return null; // sudah dipakai oleh permintaan lain
  await setPassword(owner.userId, password);
  return owner.userId;
}

// ---- Sesi -----------------------------------------------------------------------

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db().query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [digest(token), userId, expires]);
  // Sesi kedaluwarsa dibersihkan sesekali, tidak perlu tugas terjadwal.
  await db().query("DELETE FROM sessions WHERE expires_at < now() - interval '1 day'");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db().query("DELETE FROM sessions WHERE token_hash = $1", [digest(token)]);
  store.delete(COOKIE);
}

/** Pengguna yang sedang masuk, atau null. Dihitung sekali per permintaan. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const { rows } = await db().query<User>(
    `SELECT u.id::text, u.name, u.email
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active`,
    [digest(token)],
  );
  return rows[0] ?? null;
});

/** Alamat tujuan setelah masuk. Hanya jalur di situs ini, agar tidak bisa dibelokkan ke situs lain. */
export function safeNext(value: unknown) {
  return typeof value === "string" && /^\/(?![/\\])[^\s]*$/.test(value) && value.length < 300 ? value : "/";
}
