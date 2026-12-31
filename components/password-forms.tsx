"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { aturSandi, gantiSandi, lupaSandi } from "@/app/akun/actions";
import { AUTH_LIMITS, type AuthField, type AuthState } from "@/lib/auth-form";
import { Field, PasswordField } from "./auth-form";
import { Icon } from "./icons";

const ORDER: AuthField[] = ["email", "lama", "password", "ulang"];
const hint = `Minimal ${AUTH_LIMITS.passwordMin} karakter.`;

/** Kerangka bersama: judul, isian, pesan, tombol; kursor ke isian pertama yang salah. */
function Shell({ state, action, pending, title, lead, submit, children, footer, hidden }: {
  state: AuthState; action: (f: FormData) => void; pending: boolean; title: string; lead: string;
  submit: string; children: ReactNode; footer?: ReactNode; hidden?: Record<string, string>;
}) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const first = ORDER.find((f) => state.errors?.[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state]);

  return (
    <form key={state.at ?? 0} ref={form} action={action} noValidate className="flex flex-1 flex-col">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-1.5 text-sm text-slate">{lead}</p>
      <div className="mt-8 flex flex-col gap-5">{children}</div>
      {state.message && <Alert>{state.message}</Alert>}
      <button
        type="submit" disabled={pending}
        className="mt-7 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-iris text-sm font-medium text-white shadow-lg shadow-iris/30 transition hover:bg-iris-deep disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Memproses…" : submit}
        {!pending && <Icon name="arrowUpRight" size={16} />}
      </button>
      {footer && <p className="mt-6 text-center text-sm text-slate">{footer}</p>}
    </form>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-5 flex items-start gap-2 rounded-2xl bg-red-50 dark:bg-red-500/15 px-4 py-3 text-sm text-red-700 dark:text-red-300">
      <Icon name="alert" size={18} className="mt-px shrink-0" />
      {children}
    </p>
  );
}

const backToLogin = <Link href="/masuk" className="font-medium text-accent underline-offset-4 hover:underline">Kembali ke halaman masuk</Link>;

export function LupaForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(lupaSandi, {}, "/lupa-sandi");

  if (state.done) {
    return (
      <div role="status" className="flex flex-1 flex-col">
        <span className="grid size-12 place-items-center rounded-2xl bg-iris-soft text-accent"><Icon name="mail" size={22} /></span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">Periksa email Anda</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate">
          Jika <strong className="text-ink">{state.values?.email}</strong> terdaftar, tautan untuk mengatur ulang kata sandi
          sudah dikirim. Tautan berlaku 30 menit dan hanya bisa dipakai sekali.
        </p>
        <p className="mt-4 rounded-2xl bg-mute px-4 py-3 text-xs leading-relaxed text-slate">
          Tidak ada email? Periksa folder spam, atau minta lagi beberapa menit lagi.
        </p>
        <p className="mt-8 text-center text-sm">{backToLogin}</p>
      </div>
    );
  }

  return (
    <Shell
      state={state} action={action} pending={pending} title="Lupa kata sandi"
      lead="Tulis email akun Anda. Kami kirim tautan untuk membuat kata sandi baru." submit="Kirim tautan"
      footer={<>Ingat kata sandinya? {backToLogin}</>}
    >
      <Field
        name="email" label="Email" type="email" icon="mail" autoComplete="email" inputMode="email"
        defaultValue={state.values?.email} maxLength={AUTH_LIMITS.email} placeholder="nama@perusahaan.com" error={state.errors?.email}
      />
    </Shell>
  );
}

export function AturForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(aturSandi, {}, "/atur-sandi");
  return (
    <Shell
      state={state} action={action} pending={pending} title="Buat kata sandi baru" hidden={{ token }}
      lead={`Untuk akun ${email}. Setelah disimpan, semua perangkat lain otomatis keluar.`} submit="Simpan dan masuk"
    >
      <PasswordField name="password" label="Kata sandi baru" autoComplete="new-password" hint={hint} error={state.errors?.password} />
      <PasswordField name="ulang" label="Ulangi kata sandi baru" autoComplete="new-password" error={state.errors?.ulang} />
    </Shell>
  );
}

export function GantiForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(gantiSandi, {}, "/akun/sandi");
  return (
    <Shell
      state={state} action={action} pending={pending} title="Ganti kata sandi"
      lead={`Akun ${email}. Perangkat lain akan otomatis keluar setelah kata sandi diganti.`} submit="Ganti kata sandi"
      footer={<Link href="/" className="font-medium text-accent underline-offset-4 hover:underline">Batal, kembali ke bank sinyal</Link>}
    >
      <PasswordField name="lama" label="Kata sandi sekarang" autoComplete="current-password" error={state.errors?.lama} />
      <PasswordField name="password" label="Kata sandi baru" autoComplete="new-password" hint={hint} error={state.errors?.password} />
      <PasswordField name="ulang" label="Ulangi kata sandi baru" autoComplete="new-password" error={state.errors?.ulang} />
    </Shell>
  );
}
