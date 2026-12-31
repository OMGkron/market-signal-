import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { circleButton, Icon } from "@/components/icons";
import { ImportFlow } from "@/components/import-flow";
import { TopBar } from "@/components/top-bar";
import { aiReady } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { todayWib } from "@/lib/date-range";
import { ACCEPT } from "@/lib/file-text";
import { getOptions } from "@/lib/signals";

export const metadata: Metadata = { title: "Impor dari file · Stigmergy Semeru" };

export default async function ImporPage() {
  await connection();
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/masuk?lanjut=/impor");
  const options = await getOptions().catch((error) => {
    console.error("Gagal membaca database:", error);
    return null;
  });

  return (
    <div className="min-h-dvh bg-canvas p-3 sm:p-6">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-6 rounded-[2rem] bg-white p-4 shadow-xl shadow-ink/5 sm:p-7">
        <TopBar user={user} sources={options?.sources ?? []} active={null} total={null} />

        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" aria-label="Kembali ke bank sinyal" className={`${circleButton} size-11`}>
            <Icon name="arrowLeft" />
          </Link>
          <div className="mr-auto min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Impor dari file</h1>
            <p className="mt-1 max-w-[60ch] text-sm text-slate">
              Unggah laporan atau ekspor chat. AI memisahkan temuannya menjadi sinyal, Anda meninjau sebelum disimpan.
            </p>
          </div>
          <Link href="/catat" className="flex h-11 items-center gap-2 rounded-full border border-stroke px-5 text-sm font-medium transition hover:border-iris hover:text-iris">
            <Icon name="plus" size={16} />
            Catat manual
          </Link>
        </div>

        {options && options.sources.length > 0 ? (
          <ImportFlow sources={options.sources} accept={ACCEPT} ready={aiReady()} today={todayWib()} />
        ) : (
          <main className="rounded-[1.75rem] bg-night p-6 text-white sm:p-8">
            <span className="grid size-10 place-items-center rounded-full bg-red-500/20 text-red-300"><Icon name="alert" /></span>
            <h2 className="mt-4 text-lg font-semibold">{options ? "Belum ada sumber aktif" : "Database belum tersambung"}</h2>
            <p className="mt-2 max-w-xl leading-relaxed text-white/75">Muat ulang halaman ini setelah database siap.</p>
          </main>
        )}
      </div>
    </div>
  );
}
