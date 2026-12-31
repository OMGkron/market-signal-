import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LupaForm } from "@/components/password-forms";

export const metadata: Metadata = { title: "Lupa kata sandi · Stigmergy Semeru" };

export default function Page() {
  return (
    <AuthShell mode={null}>
      <LupaForm />
    </AuthShell>
  );
}
