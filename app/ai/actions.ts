"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AiError } from "@/lib/ai";
import { IMPORT_MAX, type Candidate, type ImportState, type SummaryState } from "@/lib/ai-form";
import { extractSignals, summarizeSignals } from "@/lib/ai-tasks";
import { getCurrentUser } from "@/lib/auth";
import { cleanRange, rangeLabel, todayWib } from "@/lib/date-range";
import { fileToText, FileError } from "@/lib/file-text";
import { LIMITS } from "@/lib/signal-form";
import { existingNotes, getOptions, getSignals, saveImport, startImport, type Filters, type ImportRow } from "@/lib/signals";

const text = (form: FormData, key: string, max = 100) => {
  const v = form.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};

function failure(error: unknown, what: string) {
  if (error instanceof AiError || error instanceof FileError) return error.message;
  console.error(`Gagal ${what}:`, error);
  return `Gagal ${what}. Coba lagi sebentar lagi.`;
}

/** Ringkasan AI dari sinyal yang sedang tampil (mengikuti filter dan tanggal). */
export async function ringkasSinyal(_prev: SummaryState, form: FormData): Promise<SummaryState> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");
  const filters: Filters = {
    q: text(form, "q"), sumber: text(form, "sumber"), kategori: text(form, "kategori"),
    ...cleanRange(text(form, "dari"), text(form, "sampai")),
  };
  try {
    const [signals, options] = await Promise.all([getSignals(filters), getOptions()]);
    if (!signals.length) return { at: Date.now(), message: "Tidak ada sinyal untuk diringkas pada tampilan ini." };
    const scope = [
      rangeLabel(filters.dari, filters.sampai) ? `tanggal ${rangeLabel(filters.dari, filters.sampai)}` : `${signals.length} sinyal terbaru`,
      filters.sumber && `sumber ${options.sources.find((s) => s.code === filters.sumber)?.name ?? filters.sumber}`,
      filters.kategori && `kategori ${options.categories.find((c) => c.code === filters.kategori)?.name ?? filters.kategori}`,
      filters.q && `pencarian "${filters.q}"`,
    ].filter(Boolean).join(", ");
    return { at: Date.now(), result: await summarizeSignals(signals, scope) };
  } catch (error) {
    return { at: Date.now(), message: failure(error, "membuat ringkasan") };
  }
}

/** Langkah 1: baca file, minta AI memisahkan sinyalnya. Belum ada yang masuk bank sinyal. */
export async function bacaFile(_prev: ImportState, form: FormData): Promise<ImportState> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk?lanjut=/impor");
  const file = form.get("file");
  const sumber = text(form, "sumber");
  if (!(file instanceof File) || !file.name) return { at: Date.now(), message: "Pilih file yang akan dibaca." };
  try {
    const { sources } = await getOptions();
    if (!sources.some((s) => s.code === sumber)) return { at: Date.now(), message: "Pilih sumber utama file ini." };
    const { text: content, truncated } = await fileToText(file);
    const { signals, note } = await extractSignals(content, file.name, sources, sumber);
    if (!signals.length) {
      return { at: Date.now(), fileName: file.name, message: `AI tidak menemukan sinyal di file ini.${note ? ` ${note}` : ""}` };
    }
    const seen = await existingNotes(signals.map((s) => s.catatan));
    const run = await startImport(sumber, file.name, user.id, signals.length);
    if (!run) return { at: Date.now(), message: "Sumber ini tidak tersedia lagi. Pilih sumber lain." };
    const candidates: Candidate[] = signals.map((s, i) => ({ ...s, i, mirip: seen.has(s.catatan), pilih: !seen.has(s.catatan) }));
    return { at: Date.now(), run, fileName: file.name, truncated, aiNote: note, candidates };
  } catch (error) {
    return { at: Date.now(), message: failure(error, "membaca file") };
  }
}

/** Langkah 2: simpan sinyal yang dicentang setelah ditinjau. */
export async function simpanImpor(_prev: ImportState, form: FormData): Promise<ImportState> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk?lanjut=/impor");
  const run = text(form, "run", 20);
  const fileName = text(form, "file_name", 255);
  const today = todayWib();
  const order = form.getAll("baris").map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < IMPORT_MAX);

  const candidates: Candidate[] = order.map((i) => ({
    i,
    pilih: form.get(`pilih_${i}`) === "1",
    mirip: form.get(`mirip_${i}`) === "1",
    sumber: text(form, `sumber_${i}`, 40),
    pelanggan: text(form, `pelanggan_${i}`, LIMITS.pelanggan + 1),
    catatan: text(form, `catatan_${i}`, LIMITS.catatan + 1),
    tanggal: text(form, `tanggal_${i}`, 10),
  }));
  const back = (extra: ImportState): ImportState => ({ at: Date.now(), run, fileName, candidates, ...extra });
  if (!/^\d+$/.test(run)) return { at: Date.now(), message: "Unggahan ini sudah tidak berlaku. Baca ulang file-nya." };

  const chosen = candidates.filter((c) => c.pilih);
  if (!chosen.length) return back({ message: "Centang minimal satu sinyal untuk disimpan." });

  let sources;
  try {
    sources = (await getOptions()).sources;
  } catch (error) {
    return back({ message: failure(error, "menyimpan") });
  }
  const errors: Record<number, string> = {};
  for (const c of chosen) {
    if (!sources.some((s) => s.code === c.sumber)) errors[c.i] = "Pilih sumber.";
    else if (!c.pelanggan) errors[c.i] = "Nama pelanggan wajib diisi.";
    else if (c.pelanggan.length > LIMITS.pelanggan) errors[c.i] = `Nama pelanggan paling banyak ${LIMITS.pelanggan} karakter.`;
    else if (!c.catatan) errors[c.i] = "Catatan wajib diisi.";
    else if (c.catatan.length > LIMITS.catatan) errors[c.i] = `Catatan paling banyak ${LIMITS.catatan} karakter.`;
    else if (c.tanggal && (!/^\d{4}-\d{2}-\d{2}$/.test(c.tanggal) || Number.isNaN(Date.parse(c.tanggal)))) errors[c.i] = "Tanggal tidak dikenali.";
    else if (c.tanggal && c.tanggal > today) errors[c.i] = "Tanggal kejadian tidak boleh di masa depan.";
  }
  if (Object.keys(errors).length) return back({ errors, message: "Periksa lagi sinyal yang ditandai." });

  const rows: ImportRow[] = chosen.map((c) => ({
    i: c.i, sourceCode: c.sumber, customerName: c.pelanggan, originalNote: c.catatan,
    occurredAt: c.tanggal ? `${c.tanggal}T00:00:00+07:00` : null,
  }));
  let result;
  try {
    result = await saveImport(run, user.id, user.name, rows);
  } catch (error) {
    return back({ message: `${failure(error, "menyimpan")} Sinyal tidak akan tercatat dua kali.` });
  }
  if (!result) return { at: Date.now(), message: "Unggahan ini tidak ditemukan. Baca ulang file-nya." };

  revalidatePath("/");
  redirect(`/?impor=${result.saved.length}`);
}
