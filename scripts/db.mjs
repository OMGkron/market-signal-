// Perintah database: setup | migrate | seed | check | contoh | contoh-hapus
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";

const root = new URL("../", import.meta.url);
const envFile = new URL(".env.local", root);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const commands = { setup, migrate, seed, check, contoh, "contoh-hapus": hapusContoh };
const run = commands[process.argv[2]];
if (!run) fail(`Pilih salah satu: ${Object.keys(commands).join(", ")}`);

// Migrasi butuh koneksi langsung: advisory lock tidak andal lewat pooler.
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) fail("DATABASE_URL_UNPOOLED belum diisi di .env.local. Lihat README langkah 3.");

const db = new pg.Client({ connectionString: url });
try {
  await db.connect();
  await run();
} catch (error) {
  console.error(`Gagal: ${error.message || error.code}`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}

async function setup() {
  await migrate();
  await seed();
  await check();
}

async function migrate() {
  await db.query("SELECT pg_advisory_lock(728341)");
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
  const { rows } = await db.query("SELECT name, checksum FROM schema_migrations");
  const applied = new Map(rows.map((r) => [r.name, r.checksum]));

  const dir = new URL("db/migrations/", root);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  for (const name of files) {
    const sql = await readFile(new URL(name, dir), "utf8");
    const checksum = createHash("sha256").update(sql.replaceAll("\r\n", "\n")).digest("hex");
    if (applied.has(name)) {
      if (applied.get(name) !== checksum)
        throw new Error(`${name} sudah dijalankan tetapi isinya berubah. Buat file migrasi baru.`);
      console.log(`Lewati  ${name} (sudah dijalankan)`);
      continue;
    }
    await transaction(async () => {
      await db.query(sql);
      await db.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
    });
    console.log(`Selesai ${name}`);
  }
}

async function seed() {
  await runFile("db/seeds/acuan.sql");
  console.log("Selesai data acuan (sumber dan kategori)");
}

async function contoh() {
  await runFile("db/seeds/contoh.sql");
  console.log("Data contoh ditambahkan. Hapus dengan: npm run db:contoh:hapus");
}

async function hapusContoh() {
  const { rowCount } = await db.query(
    "DELETE FROM signals WHERE reporter_name = 'Data contoh' AND external_ref LIKE 'contoh-%'");
  console.log(`${rowCount} sinyal contoh dihapus`);
}

async function check() {
  const { rows } = await db.query(`SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`);
  const result = [];
  for (const { table_name } of rows) {
    const count = await db.query(`SELECT count(*)::int AS n FROM ${pg.escapeIdentifier(table_name)}`);
    result.push({ tabel: table_name, baris: count.rows[0].n });
  }
  console.table(result);
}

async function runFile(path) {
  const sql = await readFile(new URL(path, root), "utf8");
  await transaction(() => db.query(sql));
}

async function transaction(work) {
  await db.query("BEGIN");
  try {
    await work();
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
