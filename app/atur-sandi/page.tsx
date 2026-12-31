import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AuthShell } from "@/components/auth-shell";
import { Icon } from "@/components/icons";
import { AturForm } from "@/components/password-forms";
import { findResetToken } from "@/lib/auth";

export const metadata: Metadata = { title: "Atur ulang kata sandi · Stigmergy Semeru", referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  await connection();
  const raw = (await searchParams).token;
  const token = typeof raw === "string" ? raw : "";
  const owner = token ? await findResetToken(token).catch(() => null) : null;

  return (
    <AuthShell mode={null}>
      {owner ? (
        <AturForm token={token} email={owner.email} />
      ) : (
        <div className="flex flex-1 flex-col">
          <span className="grid size-12 place-items-center rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-500"><Icon name="alert" size={22} /></span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight">Tautan tidak berlaku</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate">
            Tautan atur ulang hanya berlaku 30 menit dan hanya bisa dipakai sekali. Minta tautan baru untuk melanjutkan.
          </p>
          <Link href="/lupa-sandi" className="mt-8 flex h-12 items-center justify-center rounded-full bg-iris text-sm font-medium text-white shadow-lg shadow-iris/30 hover:bg-iris-deep">
            Minta tautan baru
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
