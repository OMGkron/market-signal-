import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { GantiForm } from "@/components/password-forms";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Ganti kata sandi · Stigmergy Semeru" };

export default async function Page() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/masuk?lanjut=/akun/sandi");
  return (
    <AuthShell mode={null}>
      <GantiForm email={user.email} />
    </AuthShell>
  );
}
