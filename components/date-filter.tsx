"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Filters } from "@/lib/signals";
import { rangeLabel, shiftDay } from "@/lib/date-range";
import { circleButton, Icon } from "./icons";

const field =
  "h-11 w-full rounded-full border border-stroke bg-surface px-4 text-sm text-ink transition hover:border-iris focus-visible:border-iris";

/**
 * Tombol kalender di samping judul. Membuka panel untuk memilih tanggal,
 * agar sinyal lama (di luar 50 terbaru) bisa dilihat. Memakai <details> dan
 * formulir GET biasa, jadi tetap berfungsi tanpa JavaScript.
 * `today` dihitung di server (WIB) supaya tampilan server dan browser sama.
 */
export function DateFilter({ filters, today }: { filters: Filters; today: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const active = Boolean(filters.dari || filters.sampai);

  // Tutup saat klik di luar panel atau tekan Escape.
  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        el.open = false;
        el.querySelector("summary")?.focus();
      } else if (!el.contains(e.target as Node)) {
        el.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  // Pertahankan pencarian, sumber, dan kategori yang sedang dipakai.
  const keep = { q: filters.q, sumber: filters.sumber, kategori: filters.kategori };
  const href = (dari: string, sampai: string) => {
    const p = new URLSearchParams(
      Object.entries({ ...keep, dari, sampai }).filter(([, v]) => v),
    ).toString();
    return p ? `/?${p}#sinyal` : "/#sinyal";
  };
  const monthStart = `${today.slice(0, 8)}01`;
  const presets = [
    { label: "Hari ini", dari: today, sampai: today },
    { label: "Kemarin", dari: shiftDay(today, -1), sampai: shiftDay(today, -1) },
    { label: "7 hari terakhir", dari: shiftDay(today, -6), sampai: today },
    { label: "30 hari terakhir", dari: shiftDay(today, -29), sampai: today },
    { label: "Bulan ini", dari: monthStart, sampai: today },
    { label: "Bulan lalu", dari: `${shiftDay(monthStart, -1).slice(0, 8)}01`, sampai: shiftDay(monthStart, -1) },
  ];

  return (
    <details ref={ref} className="group relative">
      <summary
        aria-label={active ? `Tanggal: ${rangeLabel(filters.dari, filters.sampai)}. Ubah tanggal` : "Pilih tanggal untuk melihat sinyal lama"}
        title="Lihat sinyal per tanggal"
        className={`${circleButton} size-11 cursor-pointer list-none group-open:border-iris group-open:text-accent [&::-webkit-details-marker]:hidden ${active ? "border-iris bg-iris-soft text-accent" : ""}`}
      >
        <Icon name="calendar" />
        {active && <span className="absolute right-0.5 top-0.5 size-2.5 rounded-full border-2 border-surface bg-iris" />}
      </summary>

      <div
        role="dialog" aria-label="Pilih tanggal"
        className="absolute right-0 top-[calc(100%+0.5rem)] z-30 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border border-stroke bg-surface p-4 shadow-2xl shadow-night/15"
      >
        <p className="text-sm font-medium">Lihat sinyal per tanggal</p>
        <p className="mt-0.5 text-xs text-slate">Tanggal sinyal dicatat, waktu WIB.</p>

        <ul className="mt-3 flex flex-wrap gap-2">
          {presets.map((p) => {
            const on = filters.dari === p.dari && filters.sampai === p.sampai;
            return (
              <li key={p.label}>
                <Link
                  href={href(p.dari, p.sampai)} onClick={close} aria-current={on ? "true" : undefined}
                  className={`block rounded-full border px-3 py-1.5 text-xs transition ${on ? "border-iris bg-iris text-white" : "border-stroke hover:border-iris hover:text-accent"}`}
                >
                  {p.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <form action="/" onSubmit={close} className="mt-4 border-t border-stroke pt-4">
          {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-slate">
              Dari tanggal
              <input type="date" name="dari" defaultValue={filters.dari} max={today} className={`${field} mt-1 px-3`} />
            </label>
            <label className="text-xs text-slate">
              Sampai tanggal
              <input type="date" name="sampai" defaultValue={filters.sampai} max={today} className={`${field} mt-1 px-3`} />
            </label>
          </div>
          <p className="mt-2 text-xs text-slate">Isi satu tanggal saja di kedua kolom untuk melihat satu hari.</p>
          <div className="mt-3 flex items-center gap-2">
            <button className="h-10 flex-1 cursor-pointer rounded-full bg-iris px-4 text-sm font-medium text-white shadow-lg shadow-iris/30 transition hover:bg-iris-deep">
              Tampilkan
            </button>
            {active && (
              <Link href={href("", "")} onClick={close} className="flex h-10 items-center rounded-full border border-stroke px-4 text-sm hover:border-iris hover:text-accent">
                Semua tanggal
              </Link>
            )}
          </div>
        </form>
      </div>
    </details>
  );
}
