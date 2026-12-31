import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { ThemeToggle } from "./theme-toggle";

const perks: { icon: IconName; text: string }[] = [
  { icon: "plus", text: "Catat sinyal atas nama Anda sendiri" },
  { icon: "chart", text: "Lihat ringkasan dan diagram sinyal tim" },
  { icon: "lock", text: "Catatan asli terkunci setelah disimpan" },
];

const bars = [28, 46, 38, 64, 52, 100];

/** Kerangka halaman Masuk dan Daftar: panel gelap di kiri, formulir dengan tab di kanan. */
export function AuthShell({ mode, next = "/", children }: { mode: "masuk" | "daftar" | null; next?: string; children: ReactNode }) {
  const q = next === "/" ? "" : `?lanjut=${encodeURIComponent(next)}`;
  const tabs = [
    { id: "masuk", label: "Masuk", href: `/masuk${q}` },
    { id: "daftar", label: "Daftar", href: `/daftar${q}` },
  ] as const;

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-3 sm:p-6">
      <div className="grid w-full max-w-5xl gap-3 rounded-[2rem] bg-surface p-3 shadow-xl shadow-night/5 lg:grid-cols-[1fr_1.05fr]">
        <aside className="relative hidden flex-col gap-6 overflow-hidden rounded-[1.75rem] bg-night p-7 text-white lg:flex">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo />
            <span className="leading-tight">
              <span className="block text-lg font-bold tracking-tight">STIGMERGY</span>
              <span className="block text-[0.7rem] text-white/60">Bank sinyal pasar tim Semeru</span>
            </span>
          </Link>

          <div>
            <h2 className="text-3xl font-semibold leading-tight tracking-tight">Jejak kecil dari lapangan, terbaca bersama.</h2>
            <p className="mt-3 max-w-[38ch] text-sm leading-relaxed text-white/65">
              Setiap catatan tim menjadi petunjuk bagi yang lain. Masuk untuk mulai meninggalkan jejak.
            </p>
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-[#7466f7] via-[#6a5cf2] to-[#5446d6] p-5" aria-hidden>
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/75">Sinyal per hari</span>
              <span className="grid size-7 place-items-center rounded-lg bg-white/20"><Icon name="calendar" size={14} /></span>
            </div>
            <p className="mt-2 text-3xl font-semibold tracking-tight">12 <span className="text-base font-normal">sinyal</span></p>
            <div className="mt-4 flex h-20 items-end justify-between gap-2.5">
              {bars.map((h, i) => (
                <span key={i} style={{ height: `${h}%` }}
                  className={`w-full rounded-md ${i === bars.length - 1 ? "bg-white" : "bg-white/30"}`} />
              ))}
            </div>
          </div>

          <ul className="mt-auto space-y-3 text-sm">
            {perks.map((p) => (
              <li key={p.text} className="flex items-center gap-3 text-white/80">
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/25"><Icon name={p.icon} size={15} /></span>
                {p.text}
              </li>
            ))}
          </ul>
        </aside>

        <main className="relative flex flex-col px-3 pb-6 pt-20 sm:px-8 lg:px-10">
          {/* Tab di takik atas, seperti panel daftar sinyal. */}
          <nav aria-label="Akun" className="absolute left-1/2 -top-3 -translate-x-1/2 rounded-b-[1.4rem] bg-night px-2 pb-2">
            <span aria-hidden className="absolute -left-5 top-0 size-5 bg-[radial-gradient(circle_at_0_100%,transparent_1.25rem,var(--color-night)_1.3rem)]" />
            <span aria-hidden className="absolute -right-5 top-0 size-5 bg-[radial-gradient(circle_at_100%_100%,transparent_1.25rem,var(--color-night)_1.3rem)]" />
            <ul className="flex gap-1 rounded-full bg-white/10 p-1">
              {tabs.map((t) => (
                <li key={t.id}>
                  <Link
                    href={t.href} aria-current={mode === t.id ? "page" : undefined}
                    className={`block rounded-full px-6 py-2 text-xs font-medium transition ${
                      mode === t.id ? "bg-iris text-white shadow-md" : "text-white/80 hover:text-white"
                    }`}
                  >
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <ThemeToggle className="absolute right-1 top-1" />

          <Link href="/" className="mb-6 flex items-center gap-2.5 lg:hidden">
            <Logo />
            <span className="text-lg font-bold tracking-tight">STIGMERGY</span>
          </Link>
          {children}
        </main>
      </div>
    </div>
  );
}

export function Logo() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <defs>
        <linearGradient id="auth-logo" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#b9b2ff" />
          <stop offset="1" stopColor="#4b3fd1" />
        </linearGradient>
      </defs>
      <path d="M6 28 17 17 28 6" stroke="url(#auth-logo)" strokeWidth="2.4" strokeDasharray="2.5 3.5" strokeLinecap="round" />
      <circle cx="6" cy="28" r="4.5" fill="#b9b2ff" />
      <circle cx="17" cy="17" r="5" fill="#8f84ff" />
      <circle cx="28" cy="6" r="5.5" fill="#6656f5" />
    </svg>
  );
}
