"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { daftar, masuk } from "@/app/akun/actions";
import { AUTH_LIMITS, type AuthField, type AuthState } from "@/lib/auth-form";
import { Icon, type IconName } from "./icons";

const ORDER: AuthField[] = ["nama", "email", "password", "ulang"];

export function AuthForm({ mode, next }: { mode: "masuk" | "daftar"; next: string }) {
  const isLogin = mode === "masuk";
  const [state, action, pending] = useActionState<AuthState, FormData>(isLogin ? masuk : daftar, {}, `/${mode}`);
  const form = useRef<HTMLFormElement>(null);
  const err = state.errors ?? {};
  const val = state.values ?? {};
  const q = next === "/" ? "" : `?lanjut=${encodeURIComponent(next)}`;

  // Setelah ditolak, bawa kursor ke isian pertama yang salah.
  useEffect(() => {
    const first = ORDER.find((f) => state.errors?.[f]) ?? (state.message ? (isLogin ? "password" : undefined) : undefined);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state, isLogin]);

  return (
    <form key={state.at ?? 0} ref={form} action={action} noValidate className="flex flex-1 flex-col">
      <input type="hidden" name="lanjut" value={next} />

      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{isLogin ? "Selamat datang" : "Buat akun"}</h1>
      <p className="mt-1.5 text-sm text-slate">
        {isLogin ? "Masuk dengan email dan kata sandi akun Anda." : "Daftar untuk mencatat sinyal atas nama Anda."}
      </p>

      <div className="mt-8 flex flex-col gap-5">
        {!isLogin && (
          <Field
            name="nama" label="Nama lengkap" icon="user" autoComplete="name" defaultValue={val.nama}
            maxLength={AUTH_LIMITS.name} placeholder="Nama yang tampil sebagai pelapor" error={err.nama}
          />
        )}
        <Field
          name="email" label="Email" type="email" icon="mail" autoComplete="email" inputMode="email"
          defaultValue={val.email} maxLength={AUTH_LIMITS.email} placeholder="nama@perusahaan.com" error={err.email}
        />
        <PasswordField
          name="password" label="Kata sandi" error={err.password}
          autoComplete={isLogin ? "current-password" : "new-password"}
          hint={isLogin ? undefined : `Minimal ${AUTH_LIMITS.passwordMin} karakter.`}
        />
        {isLogin && (
          <Link href="/lupa-sandi" className="-mt-2 self-end text-xs font-medium text-accent underline-offset-4 hover:underline">
            Lupa kata sandi?
          </Link>
        )}
        {!isLogin && <PasswordField name="ulang" label="Ulangi kata sandi" autoComplete="new-password" error={err.ulang} />}
      </div>

      {state.message && (
        <p role="alert" className="mt-5 flex items-start gap-2 rounded-2xl bg-red-50 dark:bg-red-500/15 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <Icon name="alert" size={18} className="mt-px shrink-0" />
          {state.message}
        </p>
      )}

      <button
        type="submit" disabled={pending}
        className="mt-7 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-iris text-sm font-medium text-white shadow-lg shadow-iris/30 transition hover:bg-iris-deep disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Memproses…" : isLogin ? "Masuk" : "Daftar dan masuk"}
        {!pending && <Icon name="arrowUpRight" size={16} />}
      </button>

      <p className="mt-6 text-center text-sm text-slate">
        {isLogin ? "Belum punya akun? " : "Sudah punya akun? "}
        <Link href={`/${isLogin ? "daftar" : "masuk"}${q}`} className="font-medium text-accent underline-offset-4 hover:underline">
          {isLogin ? "Daftar di sini" : "Masuk di sini"}
        </Link>
      </p>
    </form>
  );
}

const box = (bad: boolean) =>
  `h-12 w-full rounded-full border bg-surface pl-12 pr-5 text-sm text-ink transition placeholder:text-slate/70 hover:border-iris focus-visible:border-iris ${
    bad ? "border-red-400" : "border-stroke"
  }`;

export function Field({ name, label, icon, error, ...rest }: {
  name: AuthField; label: string; icon: IconName; error?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <span className="relative mt-2 block">
        <Icon name={icon} size={17} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate" />
        <input
          name={name} required aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-err` : undefined}
          className={box(Boolean(error))} {...rest}
        />
      </span>
      {error && <span id={`${name}-err`} className="mt-1.5 block text-xs text-red-600 dark:text-red-400">{error}</span>}
    </label>
  );
}

export function PasswordField({ name, label, error, hint, autoComplete }: {
  name: AuthField; label: string; error?: string; hint?: string; autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  const describedBy = error ? `${name}-err` : hint ? `${name}-hint` : undefined;
  return (
    <div>
      <label htmlFor={`f-${name}`} className="text-sm font-medium">{label}</label>
      <div className="relative mt-2">
        <Icon name="lock" size={17} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate" />
        <input
          id={`f-${name}`} name={name} type={show ? "text" : "password"} required autoComplete={autoComplete}
          maxLength={AUTH_LIMITS.passwordMax} aria-invalid={Boolean(error)} aria-describedby={describedBy}
          className={`${box(Boolean(error))} pr-14`}
        />
        <button
          type="button" onClick={() => setShow((s) => !s)} aria-pressed={show}
          aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-slate hover:bg-iris-soft hover:text-accent"
        >
          <Icon name={show ? "eyeOff" : "eye"} size={17} />
        </button>
      </div>
      {error
        ? <span id={`${name}-err`} className="mt-1.5 block text-xs text-red-600 dark:text-red-400">{error}</span>
        : hint && <span id={`${name}-hint`} className="mt-1.5 block text-xs text-slate">{hint}</span>}
    </div>
  );
}
