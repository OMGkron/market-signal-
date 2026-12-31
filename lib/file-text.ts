import "server-only";
import { strFromU8, unzipSync } from "fflate";

// Mengubah file unggahan menjadi teks biasa untuk dibaca AI.
// Didukung: .txt (termasuk ekspor chat WhatsApp), .csv, .xlsx, .docx, .pdf berisi teks.

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
/** Batas teks yang dikirim ke AI, agar muat di batas gratis Groq. */
export const MAX_TEXT_CHARS = 15_000;
export const ACCEPT = ".txt,.csv,.xlsx,.docx,.pdf";

export class FileError extends Error {}

export async function fileToText(file: File): Promise<{ text: string; truncated: boolean }> {
  if (file.size === 0) throw new FileError("File kosong.");
  if (file.size > MAX_FILE_BYTES) throw new FileError("File terlalu besar. Paling besar 4 MB.");
  const ext = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  const bytes = new Uint8Array(await file.arrayBuffer());

  let text: string;
  try {
    if (ext === "txt" || ext === "csv") text = decodeText(bytes);
    else if (ext === "xlsx") text = xlsxText(bytes);
    else if (ext === "docx") text = docxText(bytes);
    else if (ext === "pdf") text = await pdfText(bytes);
    else if (ext === "xls" || ext === "doc") throw new FileError(`Format .${ext} lama belum didukung. Simpan ulang sebagai .${ext}x lalu unggah lagi.`);
    else throw new FileError("Jenis file belum didukung. Pakai .txt, .csv, .xlsx, .docx, atau .pdf.");
  } catch (error) {
    if (error instanceof FileError) throw error;
    console.error(`Gagal membaca ${ext}:`, error);
    throw new FileError("File tidak bisa dibaca. Mungkin rusak, dikunci kata sandi, atau bukan file yang sebenarnya.");
  }

  text = text.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) {
    throw new FileError(ext === "pdf"
      ? "PDF ini tidak berisi teks (kemungkinan hasil scan atau foto). Pakai PDF yang teksnya bisa diblok/disalin."
      : "Tidak ada teks yang bisa dibaca di file ini.");
  }
  const truncated = text.length > MAX_TEXT_CHARS;
  return { text: truncated ? text.slice(0, MAX_TEXT_CHARS) : text, truncated };
}

function decodeText(bytes: Uint8Array) {
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/^\uFEFF/, "");
  // File dari Excel lama kadang bukan UTF-8; tampak sebagai karakter pengganti.
  return utf8.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(bytes) : utf8;
}

function unzip(bytes: Uint8Array, want: (name: string) => boolean) {
  const files = unzipSync(bytes, { filter: (f) => want(f.name) });
  return Object.fromEntries(Object.entries(files).map(([name, data]) => [name, strFromU8(data)]));
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function decodeXml(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(parseInt(e[1].toLowerCase() === "x" ? e.slice(2) : e.slice(1), e[1].toLowerCase() === "x" ? 16 : 10)) : entities[e] ?? m);
}
const runs = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => decodeXml(m[1])).join("");

/** .docx: paragraf menjadi baris, sel tabel dipisah " | ". */
function docxText(bytes: Uint8Array) {
  const xml = unzip(bytes, (n) => n === "word/document.xml")["word/document.xml"];
  if (!xml) throw new FileError("Ini bukan dokumen Word (.docx) yang sah.");
  const text = xml
    .replace(/<w:(instrText|delText)\b[\s\S]*?<\/w:\1>/g, "") // kode field & teks terhapus
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<\/w:tc>/g, "\u0001")
    .replace(/<\/w:tr>/g, "\u0002")
    .replace(/<[^>]+>/g, "");
  return decodeXml(text)
    .replace(/\n*\u0001\u0002/g, "\n") // sel terakhir di baris tabel
    .replace(/\n*\u0001/g, " | ")
    .replace(/\u0002/g, "\n");
}

/** .xlsx: setiap sheet menjadi baris-baris dengan sel dipisah " | ". */
function xlsxText(bytes: Uint8Array) {
  const files = unzip(bytes, (n) => n === "xl/sharedStrings.xml" || n === "xl/workbook.xml" || n === "xl/_rels/workbook.xml.rels" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  if (!files["xl/workbook.xml"]) throw new FileError("Ini bukan file Excel (.xlsx) yang sah.");
  const shared = [...(files["xl/sharedStrings.xml"] ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => runs(m[1], "t"));
  const rels = Object.fromEntries([...(files["xl/_rels/workbook.xml.rels"] ?? "").matchAll(/<Relationship\b[^>]*>/g)].map((m) => [
    m[0].match(/Id="([^"]+)"/)?.[1], m[0].match(/Target="([^"]+)"/)?.[1]?.replace(/^\/?(xl\/)?/, "xl/"),
  ]));
  const sheets = [...files["xl/workbook.xml"].matchAll(/<sheet\b[^>]*>/g)].map((m, i) => ({
    name: decodeXml(m[0].match(/name="([^"]*)"/)?.[1] ?? `Sheet${i + 1}`),
    path: rels[m[0].match(/r:id="([^"]+)"/)?.[1] ?? ""] ?? `xl/worksheets/sheet${i + 1}.xml`,
  }));

  const out: string[] = [];
  for (const sheet of sheets) {
    const xml = files[sheet.path];
    if (!xml) continue;
    const rows = [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((r) =>
      [...r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
        const col = c[1].match(/r="([A-Z]+)\d+"/)?.[1] ?? "";
        const type = c[1].match(/t="([^"]+)"/)?.[1];
        const body = c[2] ?? "";
        const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        let value = "";
        if (type === "s" && v !== undefined) value = shared[Number(v)] ?? "";
        else if (type === "inlineStr") value = runs(body, "t");
        else if (type === "b") value = v === "1" ? "TRUE" : "FALSE";
        else if (v !== undefined) value = decodeXml(v);
        return { col, value: value.trim() };
      }),
    ).filter((r) => r.some((c) => c.value));
    if (!rows.length) continue;

    // Kolom tanggal di Excel tersimpan sebagai angka seri; ubah ke yyyy-mm-dd bila judul kolomnya tanggal.
    const dateCols = new Set(rows[0].filter((c) => /tgl|tanggal|date|waktu|hari/i.test(c.value)).map((c) => c.col));
    out.push(`# Sheet: ${sheet.name}`);
    for (const [i, row] of rows.entries()) {
      out.push(row.map((c) => (i > 0 && dateCols.has(c.col) ? serialDate(c.value) : c.value)).join(" | "));
    }
    out.push("");
  }
  return out.join("\n");
}

function serialDate(value: string) {
  const n = Number(value);
  if (!/^\d+(\.\d+)?$/.test(value) || n < 20000 || n > 80000) return value;
  return new Date(Math.round((n - 25569) * 86_400_000)).toISOString().slice(0, 10);
}

async function pdfText(bytes: Uint8Array) {
  // Build "legacy" berisi polyfill untuk Node 20. Dimuat dari node_modules (lihat next.config.ts).
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: false }).promise;
  try {
    const pages: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, 100); n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      const text = content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("");
      pages.push(`# Halaman ${n}\n${text}`);
      if (pages.join("\n").length > MAX_TEXT_CHARS) break;
    }
    return pages.join("\n\n").replace(/^# Halaman \d+\n\s*$/gm, "");
  } finally {
    await doc.destroy();
  }
}
