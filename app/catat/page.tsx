import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { circleButton, Icon } from "@/components/icons";
import { SignalForm } from "@/components/signal-form";
import { TopBar } from "@/components/top-bar";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getOptions } from "@/lib/signals";

export const metadata: Metadata = { title: "Catat sinyal · Stigmergy Semeru" };

export default async function CatatPage() {
  await connection();
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/masuk?lanjut=/catat");
  const options = await getOptions().catch((error) => {
    console.error("Gagal membaca database:", error);
    return null;
  });

  return (
    <div className="min-h-dvh bg-canvas p-3 sm:p-6">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-6 rounded-[2rem] bg-surface p-4 shadow-xl shadow-night/5 sm:p-7">
        <TopBar user={user} sources={options?.sources ?? []} active={null} total={null} />

        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" aria-label="Kembali ke bank sinyal" className={`${circleButton} size-11`}>
            <Icon name="arrowLeft" />
          </Link>
          <div className="mr-auto min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Catat sinyal</h1>
            <p className="mt-1 max-w-[60ch] text-sm text-slate">
              Tulis temuan pasar apa adanya. Tim akan membaca dan mengelompokkannya nanti.
            </p>
          </div>
        </div>

        {options && options.sources.length > 0 ? (
          // Satu kunci per kunjungan halaman: dipakai lagi kalau Simpan ditekan ulang setelah gagal.
          <SignalForm sources={options.sources} submissionKey={randomUUID()} reporter={user.name} />
        ) : (
          <main className="rounded-[1.75rem] bg-night p-6 text-white sm:p-8">
            <span className="grid size-10 place-items-center rounded-full bg-red-500/20 text-red-300"><Icon name="alert" /></span>
            <h2 className="mt-4 text-lg font-semibold">{options ? "Belum ada sumber aktif" : "Database belum tersambung"}</h2>
            <p className="mt-2 max-w-xl leading-relaxed text-white/75">
              {options
                ? <>Sinyal butuh sumber. Jalankan <code className="rounded bg-white/10 px-1.5 py-0.5 text-white">npm run db:seed</code> untuk mengisi data acuan.</>
                : <>Pastikan file .env.local sudah terisi, lalu jalankan <code className="rounded bg-white/10 px-1.5 py-0.5 text-white">npm run db:setup</code> dan muat ulang halaman ini.</>}
            </p>
          </main>
        )}
      </div>
    </div>
  );
}
