import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getCurrentUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Daftar · Stigmergy Semeru" };

export default async function Page({ searchParams }: { searchParams: Promise<{ lanjut?: string | string[] }> }) {
  const next = safeNext((await searchParams).lanjut);
  // Yang sudah masuk tidak perlu melihat halaman ini.
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(next);

  return (
    <AuthShell mode="daftar" next={next}>
      <AuthForm mode="daftar" next={next} />
    </AuthShell>
  );
}
