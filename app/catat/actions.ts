"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LIMITS, type FormState } from "@/lib/signal-form";
import { createSignal } from "@/lib/signals";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Hanya untuk yang sudah masuk; pelapor diambil dari akun, bukan dari isian formulir.
export async function catatSinyal(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk?lanjut=/catat");

  const text = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" ? v.trim() : "";
  };
  const values = {
    sumber: text("sumber"), pelanggan: text("pelanggan"), catatan: text("catatan"),
    kejadian: text("kejadian"),
  };
  const key = text("submission_key");

  const errors: FormState["errors"] = {};
  if (!values.sumber) errors.sumber = "Pilih dari mana sinyal ini didapat.";
  if (!values.pelanggan) errors.pelanggan = "Tulis nama pelanggan atau tempatnya.";
  else if (values.pelanggan.length > LIMITS.pelanggan) errors.pelanggan = `Paling banyak ${LIMITS.pelanggan} karakter.`;
  if (!values.catatan) errors.catatan = "Tulis apa yang Anda lihat atau dengar.";
  else if (values.catatan.length > LIMITS.catatan) errors.catatan = `Paling banyak ${LIMITS.catatan} karakter.`;

  // Waktu kejadian diisi dalam WIB; disimpan dengan zona +07:00.
  let occurredAt: string | null = null;
  if (values.kejadian) {
    const iso = `${values.kejadian}:00+07:00`;
    const time = Date.parse(iso);
    if (!LOCAL_TIME.test(values.kejadian) || Number.isNaN(time)) errors.kejadian = "Waktu tidak dikenali.";
    else if (time > Date.now() + 5 * 60_000) errors.kejadian = "Waktu kejadian tidak boleh di masa depan.";
    else occurredAt = iso;
  }

  if (!UUID.test(key)) return { at: Date.now(), values, message: "Formulir ini sudah tidak berlaku. Muat ulang halaman lalu coba lagi." };
  if (Object.keys(errors).length > 0) return { at: Date.now(), values, errors, message: "Periksa lagi isian yang ditandai." };

  let signalNo: string | null;
  try {
    signalNo = await createSignal({
      submissionKey: key, sourceCode: values.sumber, customerName: values.pelanggan,
      originalNote: values.catatan, reporterId: user.id, reporterName: user.name, occurredAt,
    });
  } catch (error) {
    console.error("Gagal menyimpan sinyal:", error);
    return { at: Date.now(), values, message: "Sinyal belum tersimpan karena database tidak bisa dihubungi. Tekan Simpan lagi; sinyal tidak akan tercatat dua kali." };
  }
  if (!signalNo) return { at: Date.now(), values, errors: { sumber: "Sumber ini tidak tersedia lagi. Pilih sumber lain." } };

  revalidatePath("/");
  redirect(`/?baru=${encodeURIComponent(signalNo)}`);
}
