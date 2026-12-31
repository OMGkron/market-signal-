import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSignalsSince } from "@/lib/signals";

/**
 * GET /api/sinyal/baru?sejak=<id>
 * Dipanggil berkala oleh browser untuk bunyi notifikasi. Tanpa `sejak`, hanya mengembalikan id terbaru.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return Response.json({ error: "Belum masuk" }, { status: 401 });

  const since = request.nextUrl.searchParams.get("sejak");
  if (since !== null && !/^\d{1,18}$/.test(since)) return Response.json({ error: "sejak tidak valid" }, { status: 400 });

  try {
    const result = await getSignalsSince(since, user.id);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Gagal memeriksa sinyal baru:", error);
    return Response.json({ error: "Database tidak bisa dihubungi" }, { status: 503 });
  }
}
