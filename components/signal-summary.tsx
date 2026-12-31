import Link from "next/link";
import type { Option, Signal } from "@/lib/signals";
import { Icon, type IconName } from "./icons";

const DAY = 86_400_000;
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }); // yyyy-mm-dd
const weekday = new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "Asia/Jakarta" });
const dayMonth = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

const card = "relative flex min-h-64 flex-col overflow-hidden rounded-3xl border border-stroke bg-surface p-5";

function CardHead({ title, icon, tone }: { title: string; icon: IconName; tone: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-sm font-medium">{title}</h2>
      <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${tone}`}><Icon name={icon} size={15} /></span>
    </div>
  );
}

function Trend({ dir, value, rest, tone }: { dir: "up" | "down"; value: string; rest: string; tone: string }) {
  return (
    <p className="mt-1 flex items-center gap-1 text-xs text-slate">
      <Icon name={dir === "up" ? "arrowUp" : "arrowDown"} size={12} className={tone} />
      <span className={tone}>{value}</span> {rest}
    </p>
  );
}

/** Jumlah sinyal per hari untuk `days` hari, berakhir di hari sinyal terbaru. */
function perDay(signals: Signal[], days: number) {
  const end = signals[0].recorded_at.getTime();
  const counts = new Map<string, number>();
  for (const s of signals) {
    const k = dayKey.format(s.recorded_at);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(end - (days - 1 - i) * DAY);
    return { key: dayKey.format(d), label: weekday.format(d), count: counts.get(dayKey.format(d)) ?? 0, date: d };
  });
}

/** Empat kartu ringkasan dari sinyal yang sedang tampil (paling banyak 50 terbaru). */
export function Summary({ signals, sources }: { signals: Signal[]; sources: Option[] }) {
  const total = signals.length;
  const uncategorized = signals.filter((s) => s.category_codes.includes("belum-dikategorikan")).length;
  const share = Math.round((uncategorized / total) * 100);

  const bars = perDay(signals, 6);
  const line = perDay(signals, 10);
  const lastHalf = line.slice(5).reduce((n, d) => n + d.count, 0);
  const firstHalf = line.slice(0, 5).reduce((n, d) => n + d.count, 0);
  const avg = line.reduce((n, d) => n + d.count, 0) / line.length;

  const reporters = new Set(signals.map((s) => s.reporter_name)).size;
  const bySource = [...signals.reduce((m, s) => m.set(s.source_name, (m.get(s.source_name) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1]);
  const codeOf = (name: string) => sources.find((o) => o.name === name)?.code;

  return (
    <section id="ringkasan" aria-label="Ringkasan" className="grid scroll-mt-4 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <article className={card}>
        <CardHead title="Belum dikategorikan" icon="alert" tone="bg-red-50 dark:bg-red-500/15 text-red-500" />
        <p className="mt-4 text-3xl font-semibold tracking-tight">{uncategorized} <span className="text-lg font-normal">sinyal</span></p>
        <Trend dir="up" value={`${share}%`} rest="dari sinyal yang tampil" tone="text-red-500" />
        <div className="-mx-5 -mb-5 mt-auto flex items-center gap-4 bg-gradient-to-b from-mute to-iris-soft px-5 py-4">
          <Donut part={uncategorized} whole={total} />
          <ul className="space-y-1.5 text-xs">
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-red-400" />Belum: {uncategorized}</li>
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-iris" />Sudah: {total - uncategorized}</li>
          </ul>
        </div>
      </article>

      <article className={card}>
        <CardHead title="Sinyal per hari" icon="calendar" tone="bg-iris-soft text-accent" />
        <p className="mt-4 text-3xl font-semibold tracking-tight">{bars.at(-1)!.count} <span className="text-lg font-normal">sinyal</span></p>
        <p className="mt-1 text-xs text-slate">pada {dayMonth.format(bars.at(-1)!.date)}, hari sinyal terakhir</p>
        <BarChart days={bars} />
      </article>

      <article className={card}>
        <CardHead title="Rata-rata per hari" icon="clock" tone="bg-sky-50 dark:bg-sky-500/15 text-sky-500" />
        <p className="mt-4 text-3xl font-semibold tracking-tight">
          {avg.toLocaleString("id-ID", { maximumFractionDigits: 1 })} <span className="text-lg font-normal">sinyal</span>
        </p>
        <Trend
          dir={lastHalf >= firstHalf ? "up" : "down"} value={`${Math.abs(lastHalf - firstHalf)} sinyal`}
          rest="dibanding 5 hari sebelumnya" tone="text-sky-500"
        />
        <LineChart days={line} />
      </article>

      <article className={card}>
        <CardHead title="Sumber teratas" icon="layers" tone="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-500" />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight">{bySource[0][1]} <span className="text-lg font-normal">sinyal</span></p>
          <span className="max-w-full truncate rounded-full border border-stroke px-2.5 py-1 text-xs">{bySource[0][0]}</span>
        </div>
        <p className="mt-1 text-xs text-slate">dari {reporters} orang pelapor</p>
        <ul aria-label="Sinyal per sumber" className="-mx-5 -mb-5 mt-auto flex items-end gap-1.5 px-3 pt-4">
          {bySource.slice(0, 3).map(([name, n], i) => (
            <li
              key={name}
              className={`flex min-w-0 flex-1 flex-col gap-1 rounded-t-xl p-2.5 text-[0.7rem] ${
                i === 0 ? "h-28 bg-gradient-to-b from-[#8a7dff] to-iris text-white" : "h-24 border border-b-0 border-stroke bg-mute text-slate"
              }`}
            >
              <span className={`font-semibold ${i === 0 ? "" : "text-ink"}`}>{n} sinyal</span>
              <span className={`truncate ${i === 0 ? "mt-auto" : ""}`}>{name}</span>
            </li>
          ))}
        </ul>
        {codeOf(bySource[0][0]) && (
          <Link
            href={`/?sumber=${encodeURIComponent(codeOf(bySource[0][0])!)}`}
            className="absolute bottom-4 right-4 rounded-full bg-night px-4 py-2 text-xs font-medium text-white shadow-lg transition hover:bg-iris"
          >
            Lihat sinyal
          </Link>
        )}
      </article>
    </section>
  );
}

function Donut({ part, whole }: { part: number; whole: number }) {
  const r = 26, c = 2 * Math.PI * r, frac = whole ? part / whole : 0;
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label={`${Math.round(frac * 100)}% belum dikategorikan`}>
      <circle cx="36" cy="36" r={r} fill="none" stroke="#6656f5" strokeWidth="10" />
      <circle cx="36" cy="36" r={r} fill="none" stroke="#f87171" strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${frac * c} ${c}`} transform="rotate(-90 36 36)" />
      <text x="36" y="40" textAnchor="middle" fontSize="12" fontWeight="600" className="fill-ink">{Math.round(frac * 100)}%</text>
    </svg>
  );
}

function BarChart({ days }: { days: { key: string; label: string; count: number }[] }) {
  const top = Math.max(...days.map((d) => d.count), 1);
  return (
    <figure className="mt-auto pt-4" aria-label="Jumlah sinyal per hari, enam hari terakhir">
      <div className="flex h-24 items-end justify-between gap-3">
        {days.map((d, i) => (
          <div
            key={d.key} title={`${d.label}: ${d.count}`} style={{ height: `${Math.max((d.count / top) * 100, 6)}%` }}
            className={`w-full max-w-5 rounded-md ${
              i === days.length - 1 ? "bg-gradient-to-b from-iris to-iris-deep" : "bg-gradient-to-b from-[#a99ffb] to-[#ddd9fd] dark:from-[#6d62c9] dark:to-[#37335c]"
            }`}
          />
        ))}
      </div>
      <figcaption className="mt-1.5 flex justify-between gap-3 text-[0.65rem] text-slate">
        {days.map((d) => <span key={d.key} className="w-full max-w-5 text-center">{d.label}</span>)}
      </figcaption>
    </figure>
  );
}

function LineChart({ days }: { days: { key: string; count: number }[] }) {
  const top = Math.max(...days.map((d) => d.count), 1);
  const step = 178 / (days.length - 1);
  const pts = days.map((d, i) => [Math.round(i * step), Math.round(92 - (d.count / top) * 76)] as const);
  const line = pts.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <svg viewBox="-4 0 188 100" className="-mx-1 mt-auto h-28 w-full" role="img" aria-label="Sinyal per hari, sepuluh hari terakhir">
      <defs>
        <linearGradient id="avg-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6656f5" stopOpacity=".22" />
          <stop offset="1" stopColor="#6656f5" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,100 ${line} 178,100`} fill="url(#avg-fill)" />
      <polyline points={line} fill="none" stroke="#6656f5" strokeWidth="1.6" strokeLinejoin="round" />
      {pts.map(([x, y], i) => (
        <circle key={days[i].key} cx={x} cy={y} r="2.6" fill="#6656f5" className="stroke-surface" strokeWidth="1" />
      ))}
    </svg>
  );
}
