// Tipe bersama untuk fitur AI (dipakai komponen klien dan server action).

export type Candidate = {
  /** Urutan di file; dipakai sebagai penanda unik saat disimpan. */
  i: number;
  pelanggan: string;
  catatan: string;
  sumber: string;
  /** yyyy-mm-dd atau "" */
  tanggal: string;
  /** Catatan yang sama persis sudah ada di bank sinyal. */
  mirip: boolean;
  pilih: boolean;
};

export type ImportState = {
  at?: number;
  message?: string;
  run?: string;
  fileName?: string;
  truncated?: boolean;
  aiNote?: string;
  candidates?: Candidate[];
  errors?: Record<number, string>;
};

export type SummaryPoint = { judul: string; isi: string; sinyal: string[] };

export type SummaryResult = {
  ringkasan: string;
  poin: SummaryPoint[];
  perhatian: { isi: string; sinyal: string[] }[];
  saran: string[];
  jumlah: number;
  dibuat: string;
};

export type SummaryState = { at?: number; message?: string; result?: SummaryResult };

export const IMPORT_MAX = 50;
