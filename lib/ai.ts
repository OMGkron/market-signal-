import "server-only";

// Koneksi ke Groq (groq.com), yang punya paket gratis dengan batas permintaan per menit/hari.
// API-nya sama dengan format OpenAI chat completions.
// Kunci hanya dibaca di server; tidak pernah dikirim ke browser.

// Daftar model yang bisa dipakai kunci Anda: GET https://api.groq.com/openai/v1/models
// (llama-3.3-70b-versatile sudah dihentikan Groq.)
const DEFAULT_MODEL = "openai/gpt-oss-120b";

/** Kesalahan yang pesannya aman ditampilkan ke pengguna. */
export class AiError extends Error {}

export function aiReady() {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

type Message = { role: "system" | "user"; content: string };

/** Meminta jawaban JSON dari model, lalu mengurainya. */
export async function askJson(messages: Message[], { maxTokens = 4000 } = {}): Promise<unknown> {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) throw new AiError("AI belum diatur. Isi GROQ_API_KEY di file .env.local, lalu jalankan ulang server.");
  const base = (process.env.GROQ_BASE_URL?.trim() || "https://api.groq.com/openai/v1").replace(/\/$/, "");
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL;

  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model, messages, temperature: 0.2, max_tokens: maxTokens,
        response_format: { type: "json_object" },
        // Model gpt-oss "berpikir" dulu; token berpikirnya ikut dihitung dalam batas gratis.
        ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (error) {
    console.error("Groq tidak bisa dihubungi:", error);
    throw new AiError("Layanan AI tidak bisa dihubungi. Periksa koneksi internet lalu coba lagi.");
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`Groq menjawab ${res.status}:`, body.slice(0, 500));
    if (res.status === 401) throw new AiError("GROQ_API_KEY ditolak. Periksa lagi kuncinya di console.groq.com.");
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after"));
      const when = Number.isFinite(wait) && wait > 0 ? `sekitar ${Math.ceil(wait / 60) > 1 ? `${Math.ceil(wait / 60)} menit` : `${Math.ceil(wait)} detik`}` : "beberapa saat";
      throw new AiError(`Batas pemakaian gratis Groq sedang tercapai. Coba lagi dalam ${when}, atau pakai file yang lebih kecil.`);
    }
    if (res.status === 413) throw new AiError("Isi yang dikirim terlalu panjang untuk AI. Pecah file menjadi beberapa bagian.");
    if (res.status === 404 || /model_not_found|model_decommissioned|does not exist|decommissioned/i.test(body)) {
      throw new AiError(`Model AI "${model}" tidak tersedia di Groq. Pilih model lain lewat GROQ_MODEL di .env.local.`);
    }
    throw new AiError("Layanan AI sedang bermasalah. Coba lagi sebentar lagi.");
  }

  const data = (await res.json().catch(() => null)) as
    | { choices?: { message?: { content?: string }; finish_reason?: string }[] }
    | null;
  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  if (!content) throw new AiError("AI tidak memberi jawaban. Coba lagi.");
  try {
    return JSON.parse(content);
  } catch {
    if (choice?.finish_reason === "length") throw new AiError("Jawaban AI terpotong karena terlalu panjang. Pecah file menjadi beberapa bagian.");
    throw new AiError("Jawaban AI tidak bisa dibaca. Coba lagi.");
  }
}

/** Ambil teks dari nilai JSON sembarang, dipotong agar aman disimpan. */
export function str(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
