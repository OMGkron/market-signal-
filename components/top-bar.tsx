import Link from "next/link";
import { keluar } from "@/app/akun/actions";
import { SignalNotifier } from "./signal-notifier";
import { ThemeToggle } from "./theme-toggle";
import type { Option } from "@/lib/signals";
import { circleButton, Icon, Initials, type IconName } from "./icons";

const shortcuts: { icon: IconName; label: string; href: string }[] = [
  { icon: "chart", label: "Ringkasan", href: "#ringkasan" },
  { icon: "search", label: "Filter", href: "#filter" },
  { icon: "doc", label: "Daftar sinyal", href: "#sinyal" },
];

/** Bilah atas: logo, jumlah sinyal, menu sumber (memakai filter ?sumber=), dan pintasan. */
export function TopBar({ user, sources, active, total, home = false }: {
  user: { name: string; email: string } | null;
  sources: Option[]; active: string | null; total: number | null; home?: boolean;
}) {
  // Di halaman utama cukup lompat ke bagiannya; dari halaman lain buka halaman utama dulu.
  const at = (hash: string) => (home ? hash : `/${hash}`);
  const menu = [{ code: "", name: "Semua" }, ...sources];
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <Link href="/" className="mr-auto flex items-center gap-2.5 lg:mr-0">
        <Logo />
        <span className="leading-tight">
          <span className="block text-lg font-bold tracking-tight">STIGMERGY</span>
          <span className="block text-[0.7rem] text-slate">Bank sinyal pasar tim Semeru</span>
        </span>
      </Link>

      <div className="order-last flex w-full min-w-0 items-center gap-2 lg:order-none lg:mx-auto lg:w-auto">
        {total !== null && (
          <span title="Sinyal yang tampil" className="hidden h-10 min-w-12 shrink-0 place-items-center rounded-2xl border border-stroke bg-surface px-3 text-sm font-semibold lg:grid">
            {total}
          </span>
        )}
        {/* Layar kecil: menu dilipat jadi beberapa baris ringkas agar semua sumber terlihat.
            Layar lebar: satu baris (digeser ke samping bila tidak muat). */}
        <nav aria-label="Sumber sinyal"
          className="min-w-0 flex-1 rounded-3xl bg-night p-1.5 lg:flex-none lg:overflow-x-auto lg:rounded-full lg:[scrollbar-width:none]">
          <ul className="flex flex-wrap items-center gap-1 lg:w-max lg:flex-nowrap">
            {total !== null && (
              <li title="Sinyal yang tampil" className="grid h-7 min-w-8 place-items-center rounded-full bg-white/10 px-2 text-xs font-semibold text-white lg:hidden">
                {total}
              </li>
            )}
            {menu.map((s) => {
              const on = s.code === active;
              return (
                <li key={s.code || "semua"} className="grow lg:grow-0">
                  <Link
                    href={s.code ? `/?sumber=${encodeURIComponent(s.code)}` : "/"} aria-current={on ? "page" : undefined}
                    className={`flex h-7 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium transition lg:h-auto lg:px-4 lg:py-2 lg:text-[0.8rem] ${
                      on ? "bg-iris text-white" : "text-white/80 hover:text-white"
                    }`}
                  >
                    {on && <span aria-hidden>+</span>}
                    {s.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden gap-2 xl:flex">
          {shortcuts.map((s) => (
            <a key={s.href} href={at(s.href)} aria-label={s.label} title={s.label} className={`${circleButton} rounded-xl`}>
              <Icon name={s.icon} />
            </a>
          ))}
        </div>
        <Link href="/catat" aria-label="Catat sinyal" title="Catat sinyal" className={`${circleButton} rounded-xl`}>
          <Icon name="plus" />
        </Link>
        <ThemeToggle className="rounded-xl" />
        {user && <SignalNotifier />}
        {user ? (
          <div className="flex items-center gap-2 rounded-full border border-stroke bg-surface py-1 pl-1 pr-1">
            <Initials name={user.name} size={32} />
            <span className="hidden max-w-36 leading-tight sm:block">
              <span className="block truncate text-xs font-semibold">{user.name}</span>
              <span className="block truncate text-[0.65rem] text-slate">{user.email}</span>
            </span>
            <Link href="/akun/sandi" aria-label="Ganti kata sandi" title="Ganti kata sandi"
              className="grid size-8 place-items-center rounded-full text-slate transition hover:bg-iris-soft hover:text-accent">
              <Icon name="lock" size={16} />
            </Link>
            <form action={keluar}>
              <button type="submit" aria-label="Keluar" title="Keluar"
                className="grid size-8 cursor-pointer place-items-center rounded-full text-slate transition hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-red-500">
                <Icon name="logout" size={16} />
              </button>
            </form>
          </div>
        ) : (
          <Link href="/masuk" className="flex h-10 items-center gap-2 rounded-full bg-night px-5 text-sm font-medium text-white transition hover:bg-iris">
            <Icon name="user" size={16} />
            Masuk
          </Link>
        )}
      </div>
    </header>
  );
}

function Logo() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <defs>
        <linearGradient id="stig-logo" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#b9b2ff" />
          <stop offset="1" stopColor="#4b3fd1" />
        </linearGradient>
      </defs>
      <path d="M6 28 17 17 28 6" stroke="url(#stig-logo)" strokeWidth="2.4" strokeDasharray="2.5 3.5" strokeLinecap="round" />
      <circle cx="6" cy="28" r="4.5" fill="#b9b2ff" />
      <circle cx="17" cy="17" r="5" fill="#8f84ff" />
      <circle cx="28" cy="6" r="5.5" fill="#6656f5" />
    </svg>
  );
}
