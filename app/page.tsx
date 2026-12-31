import { connection } from "next/server";
import { FilterForm } from "@/components/filter-form";
import { DateFilter } from "@/components/date-filter";
import { AiSummary } from "@/components/ai-summary";
import { aiReady } from "@/lib/ai";
import { cleanRange, rangeLabel, todayWib } from "@/lib/date-range";
import Link from "next/link";
import { circleButton, Icon } from "@/components/icons";
import { TopBar } from "@/components/top-bar";
import { SignalList, type SignalView } from "@/components/signal-list";
import { Summary } from "@/components/signal-summary";
import { redirect } from "next/navigation";
import { getCurrentUser, type User } from "@/lib/auth";
import { pulihkanSinyal } from "@/app/sinyal/actions";
import { getOptions, getSignals, type Filters, type Signal } from "@/lib/signals";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const waktu = new Intl.DateTimeFormat("id-ID", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "Asia/Jakarta",
});
const tanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
const jam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const text = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value.trim().slice(0, 100) : "";
  };
  const filters: Filters = {
    q: text("q"), sumber: text("sumber"), kategori: text("kategori"),
    ...cleanRange(text("dari"), text("sampai")),
  };
  const today = todayWib();
  const dateLabel = rangeLabel(filters.dari, filters.sampai);

  // Daftar sinyal hanya untuk yang sudah masuk. Dicek sebelum data dibaca.
  let user: User | null = null;
  let dbDown = false;
  try {
    user = await getCurrentUser();
  } catch (error) {
    console.error("Gagal memeriksa sesi:", error);
    dbDown = true;
  }
  if (!user && !dbDown) {
    // Bawa filter yang sedang dibuka, agar setelah masuk kembali ke tampilan yang sama.
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])),
    ).toString();
    redirect(`/masuk?lanjut=${encodeURIComponent(query ? `/?${query}` : "/")}`);
  }
  const data = user ? await load(filters) : null;
  const filtered = Boolean(filters.q || filters.sumber || filters.kategori || dateLabel);
  const saved = /^SIG-\d+$/.test(text("baru")) ? text("baru") : null;
  const newPassword = text("sandi") === "baru";
  const sig = (key: string) => (/^SIG-\d+$/.test(text(key)) ? text(key) : null);
  const removed = sig("dihapus");
  const restored = sig("pulih");
  const removeFailed = text("hapus") === "gagal";
  const imported = /^\d{1,3}$/.test(text("impor")) ? Number(text("impor")) : null;

  const signals = data?.signals ?? [];

  return (
    <div className="min-h-dvh bg-canvas p-3 sm:p-6">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-6 rounded-[2rem] bg-surface p-4 shadow-xl shadow-night/5 sm:p-7">
        <TopBar home user={user} sources={data?.options.sources ?? []} active={filters.sumber} total={data ? signals.length : null} />

        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" aria-label="Kembali ke semua sinyal" className={`${circleButton} size-11`}>
            <Icon name="arrowLeft" />
          </Link>
          <div className="mr-auto min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Bank sinyal</h1>
            <p className="mt-1 max-w-[60ch] text-sm text-slate">
              Temuan pasar yang ditinggalkan tim. Isinya laporan apa adanya, belum diverifikasi.
            </p>
          </div>
          <DateFilter filters={filters} today={today} />
          <Link href="/impor" className="flex h-11 items-center gap-2 rounded-full border border-stroke px-5 text-sm font-medium transition hover:border-iris hover:text-iris">
            <Icon name="upload" size={16} />
            Impor file
          </Link>
          <Link href="/catat" className="flex h-11 items-center gap-2 rounded-full bg-iris px-6 text-sm font-medium text-white shadow-lg shadow-iris/30 transition hover:bg-iris-deep">
            <Icon name="plus" size={16} />
            Catat sinyal
          </Link>
        </div>

        {dateLabel && (
          <p role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-iris/30 bg-iris-soft px-4 py-3 text-sm text-accent-deep">
            <span className="grid size-7 place-items-center rounded-full bg-iris text-white"><Icon name="calendar" size={15} /></span>
            <span className="mr-auto">
              Menampilkan sinyal <strong>{dateLabel}</strong>
              {signals.length === 50 && " (50 terbaru pada rentang ini; persempit tanggal untuk melihat sisanya)"}
            </span>
            <Link href={withoutDates(params)} className="font-medium underline underline-offset-4">Semua tanggal</Link>
          </p>
        )}

        {newPassword && (
          <p role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-iris-soft px-4 py-3 text-sm text-accent-deep">
            <span className="grid size-7 place-items-center rounded-full bg-iris text-white"><Icon name="lock" size={15} /></span>
            Kata sandi baru tersimpan. Perangkat lain yang memakai akun ini sudah otomatis keluar.
          </p>
        )}

        {removed && (
          <form action={pulihkanSinyal} role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-night px-4 py-3 text-sm text-white">
            <input type="hidden" name="signal_no" value={removed} />
            <span className="grid size-7 place-items-center rounded-full bg-white/15"><Icon name="trash" size={15} /></span>
            <span className="mr-auto">Sinyal <strong>{removed}</strong> dihapus dari daftar.</span>
            <button type="submit" className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-night hover:bg-white/85">
              <Icon name="undo" size={14} />
              Batalkan
            </button>
          </form>
        )}

        {restored && (
          <p role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-iris-soft px-4 py-3 text-sm text-accent-deep">
            <span className="grid size-7 place-items-center rounded-full bg-iris text-white"><Icon name="undo" size={15} /></span>
            Sinyal <strong>{restored}</strong> dikembalikan ke daftar.
          </p>
        )}

        {removeFailed && (
          <p role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-red-50 dark:bg-red-500/15 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            <Icon name="alert" size={18} />
            Sinyal tidak bisa dihapus atau dikembalikan. Hanya pencatatnya yang bisa, dan mungkin sinyal itu sudah berubah. Muat ulang halaman lalu coba lagi.
          </p>
        )}

        {imported !== null && (
          <p role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-iris-soft px-4 py-3 text-sm text-iris-deep">
            <span className="grid size-7 place-items-center rounded-full bg-iris text-white"><Icon name="check" size={15} /></span>
            <span className="mr-auto"><strong>{imported} sinyal</strong> dari file tersimpan dan sudah tampil di daftar.</span>
            <Link href="/impor" className="font-medium underline underline-offset-4">Impor file lain</Link>
          </p>
        )}

        {saved && (
          <p role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-iris-soft px-4 py-3 text-sm text-accent-deep">
            <span className="grid size-7 place-items-center rounded-full bg-iris text-white"><Icon name="check" size={15} /></span>
            <span className="mr-auto">Sinyal <strong>{saved}</strong> tersimpan dan sudah tampil di daftar.</span>
            <Link href="/catat" className="font-medium underline underline-offset-4">Catat lagi</Link>
          </p>
        )}

        {data ? (
          <>
            {signals.length > 0 && <Summary signals={signals} sources={data.options.sources} />}
            {signals.length > 0 && (
              <AiSummary
                key={JSON.stringify(filters)} filters={filters} count={signals.length} ready={aiReady()}
                scope={[dateLabel || "terbaru", filters.sumber && "sumber dipilih", filters.kategori && "kategori dipilih", filters.q && `cari "${filters.q}"`].filter(Boolean).join(" · ")}
              />
            )}
            <FilterForm filters={filters} {...data.options} />
            {signals.length > 0
              ? <SignalList categories={data.options.categories} aiReady={aiReady()} signals={signals.map((s) => toView(s, user!.id))} title={dateLabel ? `Sinyal ${dateLabel}` : filtered ? "Hasil pencarian" : "Sinyal terbaru"} />
              : <Empty filtered={filtered} />}
          </>
        ) : (
          <main className="rounded-[1.75rem] bg-night p-6 text-white sm:p-8">
            <span className="grid size-10 place-items-center rounded-full bg-red-500/20 text-red-300"><Icon name="alert" /></span>
            <h2 className="mt-4 text-lg font-semibold">Database belum tersambung</h2>
            <p className="mt-2 max-w-xl leading-relaxed text-white/75">
              Pastikan file .env.local sudah terisi, lalu jalankan{" "}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-white">npm run db:setup</code> dan
              muat ulang halaman ini. Rincian kesalahan ada di terminal.
            </p>
          </main>
        )}
      </div>
    </div>
  );
}

/** Tautan yang sama tanpa batas tanggal (filter lain tetap). */
function withoutDates(params: Record<string, string | string[] | undefined>) {
  const keep = ["q", "sumber", "kategori"].flatMap((k) => {
    const v = params[k];
    return typeof v === "string" && v.trim() ? [[k, v.trim()]] : [];
  });
  const query = new URLSearchParams(keep).toString();
  return query ? `/?${query}` : "/";
}

async function load(filters: Filters) {
  try {
    const [options, signals] = await Promise.all([getOptions(), getSignals(filters)]);
    return { options, signals };
  } catch (error) {
    console.error("Gagal membaca database:", error);
    return null;
  }
}

function toView(s: Signal, userId: string): SignalView {
  return {
    id: s.id, signal_no: s.signal_no, customer_name: s.customer_name, original_note: s.original_note,
    reporter_name: s.reporter_name, source_name: s.source_name, attachment_count: s.attachment_count,
    categories: s.category_codes.map((code, i) => ({ code, label: s.category_labels[i] })),
    iso: s.recorded_at.toISOString(), waktu: waktu.format(s.recorded_at), tanggal: tanggal.format(s.recorded_at), jam: jam.format(s.recorded_at),
    mine: s.reporter_id === userId,
  };
}

function Empty({ filtered }: { filtered: boolean }) {
  return (
    <div id="sinyal" className="rounded-[1.75rem] bg-night p-6 text-white sm:p-8">
      <span className="grid size-10 place-items-center rounded-full bg-white/10"><Icon name="search" /></span>
      <h2 className="mt-4 text-lg font-semibold">{filtered ? "Tidak ada sinyal yang cocok" : "Belum ada sinyal"}</h2>
      <p className="mt-2 text-white/75">
        {filtered
          ? "Coba kata yang lebih pendek atau hapus salah satu filter."
          : "Database sudah tersambung. Sinyal yang disimpan tim akan muncul di sini."}
      </p>
      {!filtered && (
        <Link href="/catat" className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-iris px-6 text-sm font-medium text-white transition hover:bg-iris-deep">
          <Icon name="plus" size={16} />
          Catat sinyal pertama
        </Link>
      )}
    </div>
  );
}
