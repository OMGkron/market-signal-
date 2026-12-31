import "server-only";
import { db } from "./db";

export type Signal = {
  id: string;
  signal_no: string;
  customer_name: string;
  original_note: string;
  reporter_id: string | null;
  reporter_name: string;
  recorded_at: Date;
  source_name: string;
  category_codes: string[];
  category_labels: string[];
  attachment_count: number;
};

export type Option = { code: string; name: string };
/** dari/sampai: tanggal WIB "yyyy-mm-dd", atau "" bila tidak dibatasi. */
export type Filters = { q: string; sumber: string; kategori: string; dari: string; sampai: string };

export async function getOptions() {
  const [sources, categories] = await Promise.all([
    db().query<Option>("SELECT code, name FROM sources WHERE is_active ORDER BY sort_order"),
    db().query<Option>("SELECT code, label AS name FROM categories WHERE is_active ORDER BY sort_order"),
  ]);
  return { sources: sources.rows, categories: categories.rows };
}

// Hanya sinyal "team". Sinyal "restricted" belum ditampilkan sampai ada aturan siapa yang boleh melihatnya.
// Pemanggil wajib memastikan pengguna sudah masuk (lihat app/page.tsx).
export async function getSignals({ q, sumber, kategori, dari, sampai }: Filters) {
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const { rows } = await db().query<Signal>(
    `SELECT id, signal_no, customer_name, original_note, reporter_id::text, reporter_name, recorded_at,
            source_name, category_codes, category_labels, attachment_count
     FROM signal_feed
     WHERE visibility = 'team'
       AND ($1 = '%%' OR original_note ILIKE $1 OR customer_name ILIKE $1 OR signal_no ILIKE $1)
       AND ($2 = '' OR source_code = $2)
       AND ($3 = '' OR $3 = ANY (category_codes))
       AND ($4::date IS NULL OR recorded_at >= $4::date::timestamp AT TIME ZONE 'Asia/Jakarta')
       AND ($5::date IS NULL OR recorded_at < ($5::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
     ORDER BY recorded_at DESC, id DESC
     LIMIT 50`,
    [pattern, sumber, kategori, dari || null, sampai || null],
  );
  return rows;
}

export type NewSignal = {
  submissionKey: string;
  sourceCode: string;
  customerName: string;
  originalNote: string;
  reporterId: string;
  reporterName: string;
  occurredAt: string | null; // ISO 8601 dengan zona waktu
};

/**
 * Menyimpan sinyal dari formulir. submission_key dibuat sekali saat formulir dibuka,
 * jadi mengirim ulang setelah gagal tidak membuat catatan ganda.
 * Mengembalikan nomor sinyal, atau null jika sumbernya tidak ada / tidak aktif.
 */
export async function createSignal(s: NewSignal): Promise<string | null> {
  const { rows } = await db().query<{ signal_no: string }>(
    `WITH baru AS (
       INSERT INTO signals (source_id, customer_name, original_note, capture_method,
                            reporter_id, reporter_name, occurred_at, submission_key)
       SELECT src.id, $2, $3, 'form', $7::bigint, $4, $5::timestamptz, $1::uuid
       FROM sources src
       WHERE src.code = $6 AND src.is_active
       ON CONFLICT (submission_key) DO NOTHING
       RETURNING signal_no
     )
     SELECT signal_no FROM baru
     UNION ALL
     SELECT signal_no FROM signals WHERE submission_key = $1::uuid
     LIMIT 1`,
    [s.submissionKey, s.customerName, s.originalNote, s.reporterName, s.occurredAt, s.sourceCode, s.reporterId],
  );
  return rows[0]?.signal_no ?? null;
}

/**
 * Menyembunyikan sinyal. Hanya pencatatnya yang bisa; datanya tetap di database.
 * Mengembalikan nomor sinyal, atau null jika bukan miliknya / sudah dihapus / tidak ada.
 */
export async function hideSignal(signalId: string, userId: string): Promise<string | null> {
  const { rows } = await db().query<{ signal_no: string }>(
    `UPDATE signals SET deleted_at = now(), deleted_by = $2
     WHERE id = $1 AND reporter_id = $2 AND deleted_at IS NULL
     RETURNING signal_no`,
    [signalId, userId],
  );
  return rows[0]?.signal_no ?? null;
}

/** Mengembalikan sinyal yang disembunyikan oleh pencatatnya sendiri. */
export async function restoreSignal(signalNo: string, userId: string): Promise<boolean> {
  const { rowCount } = await db().query(
    `UPDATE signals SET deleted_at = NULL, deleted_by = NULL
     WHERE signal_no = $1 AND reporter_id = $2 AND deleted_by = $2`,
    [signalNo, userId],
  );
  return rowCount === 1;
}

export type NewSignalNotice = { id: string; signal_no: string; customer_name: string; reporter_name: string; source_name: string };

/**
 * Untuk notifikasi: id sinyal terbaru, dan sinyal yang masuk setelah `afterId`
 * dari orang lain (sinyal yang dicatat sendiri tidak perlu diberi tahu).
 */
export async function getSignalsSince(afterId: string | null, userId: string) {
  const latest = await db().query<{ id: string | null }>(
    "SELECT max(id)::text AS id FROM signal_feed WHERE visibility = 'team'",
  );
  const latestId = latest.rows[0]?.id ?? "0";
  if (afterId === null || afterId === latestId) return { latestId, signals: [] as NewSignalNotice[] };
  const { rows } = await db().query<NewSignalNotice>(
    `SELECT id::text, signal_no, customer_name, reporter_name, source_name
     FROM signal_feed
     WHERE visibility = 'team' AND id > $1 AND reporter_id IS DISTINCT FROM $2
     ORDER BY id DESC LIMIT 5`,
    [afterId, userId],
  );
  return { latestId, signals: rows };
}

// ---------------------------------------------------------------------------
// Impor dari file (dibaca AI, ditinjau pengguna, lalu disimpan).
// Setiap unggahan dicatat sebagai satu baris collection_runs (method 'upload');
// setiap sinyal memakai external_ref "upload:<run>:<urutan>" sehingga simpan ulang
// tidak membuat catatan ganda.

/** Catatan mana yang sudah ada persis di bank sinyal (untuk menandai kemungkinan duplikat). */
export async function existingNotes(notes: string[]) {
  if (!notes.length) return new Set<string>();
  const { rows } = await db().query<{ original_note: string }>(
    "SELECT DISTINCT original_note FROM signals WHERE deleted_at IS NULL AND original_note = ANY ($1::text[])",
    [notes],
  );
  return new Set(rows.map((r) => r.original_note));
}

/** Memulai satu unggahan. Mengembalikan id run, atau null bila sumber tidak aktif. */
export async function startImport(sourceCode: string, fileName: string, userId: string, received: number) {
  const { rows } = await db().query<{ id: string }>(
    `INSERT INTO collection_runs (source_id, method, status, report_name, rows_received, started_by)
     SELECT id, 'upload', 'running', $2, $3, $4::bigint FROM sources WHERE code = $1 AND is_active
     RETURNING id::text`,
    [sourceCode, fileName.slice(0, 255), received, userId],
  );
  return rows[0]?.id ?? null;
}

export type ImportRow = { i: number; sourceCode: string; customerName: string; originalNote: string; occurredAt: string | null };

/**
 * Menyimpan sinyal hasil tinjauan dalam satu transaksi.
 * Bila run ini sudah pernah disimpan (klik dua kali / kirim ulang), sinyal yang lama dikembalikan.
 * Mengembalikan null bila run tidak ada atau bukan milik pengguna ini.
 */
export async function saveImport(runId: string, userId: string, userName: string, rows: ImportRow[]) {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const run = await client.query<{ status: string }>(
      "SELECT status FROM collection_runs WHERE id = $1 AND started_by = $2 AND method = 'upload' FOR UPDATE",
      [runId, userId],
    );
    if (!run.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }
    if (run.rows[0].status !== "running") {
      const old = await client.query<{ signal_no: string }>(
        "SELECT signal_no FROM signals WHERE collection_run_id = $1 ORDER BY id", [runId],
      );
      await client.query("COMMIT");
      return { saved: old.rows.map((r) => r.signal_no), repeated: true };
    }
    const saved: string[] = [];
    for (const r of rows) {
      const res = await client.query<{ signal_no: string }>(
        `INSERT INTO signals (source_id, customer_name, original_note, capture_method, reporter_id, reporter_name,
                              occurred_at, external_ref, collection_run_id)
         SELECT src.id, $2, $3, 'upload', $4::bigint, $5, $6::timestamptz, $7, $8::bigint
         FROM sources src WHERE src.code = $1 AND src.is_active
         ON CONFLICT (source_id, external_ref) DO NOTHING
         RETURNING signal_no`,
        [r.sourceCode, r.customerName, r.originalNote, userId, userName, r.occurredAt, `upload:${runId}:${r.i}`, runId],
      );
      if (res.rows[0]) saved.push(res.rows[0].signal_no);
    }
    await client.query(
      `UPDATE collection_runs
       SET status = 'success', rows_saved = $2, rows_duplicate = $3, finished_at = now()
       WHERE id = $1`,
      [runId, saved.length, rows.length - saved.length],
    );
    await client.query("COMMIT");
    return { saved, repeated: false };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------------------
// Kategori. Semua anggota tim yang sudah masuk boleh mengkategorikan sinyal.

export type CategoryGuide = { code: string; label: string; example: string | null };

/** Kategori aktif beserta contohnya (untuk saran AI). */
export async function getCategoryGuide() {
  const { rows } = await db().query<CategoryGuide>(
    "SELECT code, label, example FROM categories WHERE is_active ORDER BY sort_order",
  );
  return rows;
}

/** Satu sinyal yang tampil untuk tim, untuk dibaca AI. */
export async function getSignalNote(signalId: string) {
  const { rows } = await db().query<{ signal_no: string; customer_name: string; original_note: string; source_name: string }>(
    "SELECT signal_no, customer_name, original_note, source_name FROM signal_feed WHERE id = $1 AND visibility = 'team'",
    [signalId],
  );
  return rows[0] ?? null;
}

/**
 * Mengganti kategori sinyal dengan `codes` (kosong = kembali "Belum dikategorikan").
 * Kategori yang sudah ada dibiarkan (pemberi awalnya tetap tercatat); yang baru dicatat 'manual'.
 * Mengembalikan nomor sinyal, atau null bila sinyal tidak ada / sudah dihapus.
 */
export async function setCategories(signalId: string, codes: string[], userId: string) {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const sig = await client.query<{ signal_no: string }>(
      "SELECT signal_no FROM signals WHERE id = $1 AND deleted_at IS NULL AND visibility = 'team' FOR UPDATE",
      [signalId],
    );
    if (!sig.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query(
      `DELETE FROM signal_categories
       WHERE signal_id = $1 AND category_id NOT IN (SELECT id FROM categories WHERE code = ANY ($2::text[]) AND is_active)`,
      [signalId, codes],
    );
    await client.query(
      `INSERT INTO signal_categories (signal_id, category_id, method, assigned_by)
       SELECT $1, id, 'manual', $3::bigint FROM categories WHERE code = ANY ($2::text[]) AND is_active
       ON CONFLICT (signal_id, category_id) DO NOTHING`,
      [signalId, codes, userId],
    );
    await client.query(
      "UPDATE signals SET categories_reviewed_by = $2, categories_reviewed_at = now() WHERE id = $1",
      [signalId, userId],
    );
    await client.query("COMMIT");
    return sig.rows[0].signal_no;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
