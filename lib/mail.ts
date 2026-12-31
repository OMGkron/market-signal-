import "server-only";

export type Mail = { to: string; subject: string; text: string };

/**
 * Mengirim email. Layanan pengirim belum dipilih, jadi:
 * - saat pengembangan (npm run dev), isi email ditampilkan di terminal;
 * - di produksi, gagal dengan jelas sampai layanan disambungkan di sini
 *   (misalnya SMTP kantor atau API penyedia email).
 */
export async function sendMail(mail: Mail) {
  if (process.env.NODE_ENV !== "production") {
    console.info(
      `\n──── Email (hanya tampil saat pengembangan) ────\nKepada : ${mail.to}\nPerihal: ${mail.subject}\n\n${mail.text}\n────────────────────────────────────────────────\n`,
    );
    return;
  }
  throw new Error("Pengiriman email belum diatur. Sambungkan layanan email di lib/mail.ts.");
}

/** Alamat website untuk tautan di email. Tidak diambil dari header Host agar tidak bisa dipalsukan. */
export function appUrl() {
  const url = process.env.APP_URL?.replace(/\/+$/, "");
  if (url) return url;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  throw new Error("APP_URL belum diisi.");
}
