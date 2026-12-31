// Dipakai bersama oleh formulir (klien) dan server action /catat.

export type Field = "sumber" | "pelanggan" | "catatan" | "kejadian";

export type FormState = {
  /** Waktu jawaban; dipakai sebagai key agar formulir dibuat ulang dengan isian yang dikirim. */
  at?: number;
  message?: string;
  errors?: Partial<Record<Field, string>>;
  values?: Partial<Record<Field, string>>;
};

export const LIMITS = { pelanggan: 200, catatan: 5000 } as const;
