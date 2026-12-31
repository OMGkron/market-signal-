// Dipakai bersama oleh formulir masuk/daftar (klien) dan server action-nya.

export type AuthField = "nama" | "email" | "lama" | "password" | "ulang";

export type AuthState = {
  /** Waktu jawaban; dipakai sebagai key agar formulir dibuat ulang dengan isian yang dikirim. */
  at?: number;
  message?: string;
  /** Permintaan berhasil diproses (dipakai halaman lupa kata sandi). */
  done?: boolean;
  errors?: Partial<Record<AuthField, string>>;
  /** Kata sandi tidak pernah dikembalikan ke browser. */
  values?: Partial<Record<"nama" | "email", string>>;
};

export const AUTH_LIMITS = { name: 100, email: 254, passwordMin: 8, passwordMax: 128 } as const;
