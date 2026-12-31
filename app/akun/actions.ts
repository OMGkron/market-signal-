"use server";

import { redirect } from "next/navigation";
import {
  checkCredentials, checkOwnPassword, clientIp, createResetToken, createUser, endSession, getCurrentUser,
  normalizeEmail, recordAttempt, redeemResetToken, safeNext, setPassword, startSession, waitMinutes,
} from "@/lib/auth";
import { AUTH_LIMITS, type AuthState } from "@/lib/auth-form";
import { appUrl, sendMail } from "@/lib/mail";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const now = () => Date.now();
const tooMany = (minutes: number) => `Terlalu banyak percobaan. Coba lagi dalam ${minutes} menit.`;
const dbError = "Database tidak bisa dihubungi. Coba lagi sebentar lagi.";

const reader = (form: FormData) => (key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

/** Aturan kata sandi baru, sama untuk daftar, atur ulang, dan ganti. */
function newPasswordErrors(password: string, confirm: string, email: string): AuthState["errors"] {
  if (password.length < AUTH_LIMITS.passwordMin) return { password: `Kata sandi minimal ${AUTH_LIMITS.passwordMin} karakter.` };
  if (password.length > AUTH_LIMITS.passwordMax) return { password: `Kata sandi paling banyak ${AUTH_LIMITS.passwordMax} karakter.` };
  if (email && password.trim().toLowerCase() === email) return { password: "Jangan pakai email sebagai kata sandi." };
  if (confirm !== password) return { ulang: "Kata sandi tidak sama." };
  return {};
}

export async function masuk(_prev: AuthState, form: FormData): Promise<AuthState> {
  const get = reader(form);
  const email = normalizeEmail(get("email"));
  const password = get("password");
  const next = safeNext(get("lanjut"));
  const values = { email };

  const errors: AuthState["errors"] = {};
  if (!EMAIL.test(email)) errors.email = "Tulis alamat email yang benar.";
  if (!password) errors.password = "Tulis kata sandi Anda.";
  else if (password.length > AUTH_LIMITS.passwordMax) errors.password = "Kata sandi terlalu panjang.";
  if (Object.keys(errors).length > 0) return { at: now(), values, errors };

  let user;
  try {
    const ip = await clientIp();
    const wait = await waitMinutes("login", email, ip);
    if (wait > 0) return { at: now(), values, message: tooMany(wait) };
    user = await checkCredentials(email, password);
    await recordAttempt("login", email, ip, Boolean(user));
    if (user) await startSession(user.id);
  } catch (error) {
    console.error("Gagal masuk:", error);
    return { at: now(), values, message: dbError };
  }
  // Satu pesan untuk email tak dikenal dan kata sandi salah, agar tidak membocorkan email terdaftar.
  if (!user) return { at: now(), values, message: "Email atau kata sandi salah." };
  redirect(next);
}

export async function daftar(_prev: AuthState, form: FormData): Promise<AuthState> {
  const get = reader(form);
  const name = get("nama").trim().replace(/\s+/g, " ");
  const email = normalizeEmail(get("email"));
  const password = get("password");
  const next = safeNext(get("lanjut"));
  const values = { nama: name, email };

  const errors: AuthState["errors"] = {};
  if (!name) errors.nama = "Tulis nama Anda.";
  else if (name.length > AUTH_LIMITS.name) errors.nama = `Paling banyak ${AUTH_LIMITS.name} karakter.`;
  if (!EMAIL.test(email) || email.length > AUTH_LIMITS.email) errors.email = "Tulis alamat email yang benar.";
  Object.assign(errors, newPasswordErrors(password, get("ulang"), email));
  if (Object.keys(errors).length > 0) return { at: now(), values, errors };

  try {
    const user = await createUser(name, email, password);
    if (!user) return { at: now(), values, errors: { email: "Email ini sudah terdaftar. Silakan masuk." } };
    await startSession(user.id);
  } catch (error) {
    console.error("Gagal mendaftar:", error);
    return { at: now(), values, message: "Akun belum dibuat karena database tidak bisa dihubungi. Coba lagi." };
  }
  redirect(next);
}

export async function keluar() {
  if (await getCurrentUser()) await endSession();
  redirect("/masuk");
}

/** Lupa kata sandi: kirim tautan atur ulang. Jawabannya sama, terdaftar atau tidak. */
export async function lupaSandi(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = normalizeEmail(reader(form)("email"));
  const values = { email };
  if (!EMAIL.test(email) || email.length > AUTH_LIMITS.email) {
    return { at: now(), values, errors: { email: "Tulis alamat email yang benar." } };
  }
  try {
    const ip = await clientIp();
    const wait = await waitMinutes("reset", email, ip);
    if (wait > 0) return { at: now(), values, message: tooMany(wait) };
    await recordAttempt("reset", email, ip, true);
    const reset = await createResetToken(email);
    if (reset) {
      await sendMail({
        to: email,
        subject: "Atur ulang kata sandi Stigmergy",
        text: [
          `Halo ${reset.name},`,
          "",
          "Ada permintaan untuk mengatur ulang kata sandi akun Stigmergy Anda. Buka tautan ini:",
          `${appUrl()}/atur-sandi?token=${reset.token}`,
          "",
          `Tautan berlaku ${reset.minutes} menit dan hanya bisa dipakai sekali.`,
          "Jika Anda tidak memintanya, abaikan email ini. Kata sandi Anda tidak berubah.",
        ].join("\n"),
      });
    }
  } catch (error) {
    console.error("Gagal memproses lupa kata sandi:", error);
    return { at: now(), values, message: "Permintaan belum bisa diproses. Coba lagi sebentar lagi." };
  }
  return { at: now(), values, done: true };
}

/** Atur ulang lewat tautan email: kata sandi baru, semua sesi lama berakhir, lalu langsung masuk. */
export async function aturSandi(_prev: AuthState, form: FormData): Promise<AuthState> {
  const get = reader(form);
  const token = get("token");
  const password = get("password");
  const errors = newPasswordErrors(password, get("ulang"), "");
  if (errors && Object.keys(errors).length > 0) return { at: now(), errors };

  let userId: string | null;
  try {
    userId = await redeemResetToken(token, password);
    if (userId) await startSession(userId);
  } catch (error) {
    console.error("Gagal mengatur ulang kata sandi:", error);
    return { at: now(), message: dbError };
  }
  if (!userId) return { at: now(), message: "Tautan ini sudah tidak berlaku. Minta tautan baru di halaman Lupa kata sandi." };
  redirect("/?sandi=baru");
}

/** Ganti kata sandi saat sudah masuk. Perangkat lain ikut keluar. */
export async function gantiSandi(_prev: AuthState, form: FormData): Promise<AuthState> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk?lanjut=/akun/sandi");

  const get = reader(form);
  const current = get("lama");
  const password = get("password");
  const errors: AuthState["errors"] = {};
  if (!current) errors.lama = "Tulis kata sandi Anda sekarang.";
  Object.assign(errors, newPasswordErrors(password, get("ulang"), user.email));
  if (!errors.password && current && current === password) errors.password = "Kata sandi baru harus berbeda.";
  if (Object.keys(errors).length > 0) return { at: now(), errors };

  try {
    // Ganti kata sandi juga dibatasi, agar sesi yang tertinggal tidak bisa dipakai menebak.
    const ip = await clientIp();
    const wait = await waitMinutes("login", user.email, ip);
    if (wait > 0) return { at: now(), message: tooMany(wait) };
    const ok = await checkOwnPassword(user.id, current);
    await recordAttempt("login", user.email, ip, ok);
    if (!ok) return { at: now(), errors: { lama: "Kata sandi sekarang salah." } };
    await setPassword(user.id, password);
    await startSession(user.id);
  } catch (error) {
    console.error("Gagal mengganti kata sandi:", error);
    return { at: now(), message: dbError };
  }
  redirect("/?sandi=baru");
}
