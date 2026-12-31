import "server-only";
import { Pool } from "pg";

// Disimpan di globalThis agar hot reload tidak membuka pool baru terus-menerus.
const store = globalThis as unknown as { stigmergyPool?: Pool };

export function db(): Pool {
  if (!store.stigmergyPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL belum diisi di .env.local");
    const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 15_000 });
    // Neon memutus koneksi menganggur saat compute tidur; tanpa ini proses akan crash.
    pool.on("error", (error) => console.error("Koneksi database terputus:", error.message));
    store.stigmergyPool = pool;
  }
  return store.stigmergyPool;
}
