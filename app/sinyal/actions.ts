"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AiError } from "@/lib/ai";
import { suggestCategories } from "@/lib/ai-tasks";
import { getCurrentUser } from "@/lib/auth";
import { getCategoryGuide, getSignalNote, hideSignal, restoreSignal, setCategories } from "@/lib/signals";

export type CategoryState = { at?: number; ok?: boolean; message?: string };

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
};

/** Menyembunyikan sinyal milik sendiri. Kepemilikan diperiksa lagi di database, bukan dari tombol. */
export async function hapusSinyal(form: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");

  const id = text(form, "id");
  let signalNo: string | null = null;
  if (/^\d{1,18}$/.test(id)) {
    try {
      signalNo = await hideSignal(id, user.id);
    } catch (error) {
      console.error("Gagal menghapus sinyal:", error);
    }
  }
  revalidatePath("/");
  redirect(signalNo ? `/?dihapus=${encodeURIComponent(signalNo)}` : "/?hapus=gagal");
}

/** Membatalkan penghapusan (hanya oleh orang yang menghapusnya). */
export async function pulihkanSinyal(form: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");

  const signalNo = text(form, "signal_no");
  let ok = false;
  if (/^SIG-\d+$/.test(signalNo)) {
    try {
      ok = await restoreSignal(signalNo, user.id);
    } catch (error) {
      console.error("Gagal mengembalikan sinyal:", error);
    }
  }
  revalidatePath("/");
  redirect(ok ? `/?pulih=${encodeURIComponent(signalNo)}` : "/?hapus=gagal");
}

/** Menyimpan kategori sinyal. Semua anggota tim yang sudah masuk boleh. */
export async function kategorikanSinyal(_prev: CategoryState, form: FormData): Promise<CategoryState> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");

  const id = text(form, "id");
  const codes = [...new Set(form.getAll("kategori").filter((v): v is string => typeof v === "string"))]
    .filter((c) => /^[a-z0-9-]{1,60}$/.test(c)).slice(0, 20);
  if (!/^\d{1,18}$/.test(id)) return { at: Date.now(), message: "Sinyal tidak dikenali. Muat ulang halaman." };
  try {
    const signalNo = await setCategories(id, codes, user.id);
    if (!signalNo) return { at: Date.now(), message: "Sinyal ini sudah dihapus. Muat ulang halaman." };
  } catch (error) {
    console.error("Gagal menyimpan kategori:", error);
    return { at: Date.now(), message: "Kategori belum tersimpan karena database tidak bisa dihubungi. Coba lagi." };
  }
  revalidatePath("/");
  return { at: Date.now(), ok: true };
}

/** Saran kategori dari AI. Hanya mencentang pilihan; tidak menyimpan apa pun. */
export async function sarankanKategori(id: string): Promise<{ codes?: string[]; reason?: string; message?: string }> {
  const user = await getCurrentUser();
  if (!user) return { message: "Sesi berakhir. Masuk lagi." };
  if (!/^\d{1,18}$/.test(id)) return { message: "Sinyal tidak dikenali." };
  try {
    const [signal, categories] = await Promise.all([getSignalNote(id), getCategoryGuide()]);
    if (!signal) return { message: "Sinyal ini sudah tidak ada." };
    const { codes, reason } = await suggestCategories(signal, categories);
    return { codes, reason: reason || (codes.length ? "" : "AI tidak menemukan kategori yang cocok.") };
  } catch (error) {
    if (error instanceof AiError) return { message: error.message };
    console.error("Gagal meminta saran kategori:", error);
    return { message: "Saran AI gagal dibuat. Coba lagi sebentar lagi." };
  }
}
