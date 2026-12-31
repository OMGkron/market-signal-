import Link from "next/link";
import type { Filters, Option } from "@/lib/signals";
import { Icon } from "./icons";

const field =
  "h-11 w-full rounded-full border border-stroke bg-surface px-4 text-sm text-ink transition hover:border-iris focus-visible:border-iris";

export function FilterForm({ filters, sources, categories }: {
  filters: Filters; sources: Option[]; categories: Option[];
}) {
  const count = [filters.q, filters.sumber, filters.kategori, filters.dari || filters.sampai].filter(Boolean).length;
  return (
    <form id="filter" action="/" role="search" className="scroll-mt-4 flex flex-wrap items-center gap-3 lg:flex-nowrap">
      {/* Pencarian tetap memakai rentang tanggal yang sedang dipilih (lihat tombol kalender). */}
      {filters.dari && <input type="hidden" name="dari" value={filters.dari} />}
      {filters.sampai && <input type="hidden" name="sampai" value={filters.sampai} />}
      <p className="flex shrink-0 items-center gap-2 pr-3 text-sm font-medium">
        Filter aktif
        <span className="grid size-6 place-items-center rounded-full bg-night text-[0.7rem] text-white">{count}</span>
      </p>

      <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto]">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Cari catatan atau pelanggan</span>
          <input
            type="search" name="q" defaultValue={filters.q} maxLength={100}
            placeholder="Cari catatan atau pelanggan" className={`${field} pr-11 placeholder:text-slate`}
          />
          <Icon name="search" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
        </label>
        <Select label="Sumber" name="sumber" value={filters.sumber} placeholder="Semua sumber" options={sources} />
        <Select label="Kategori" name="kategori" value={filters.kategori} placeholder="Semua kategori"
          options={[...categories, { code: "belum-dikategorikan", name: "Belum dikategorikan" }]} />
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
          <button className="h-11 flex-1 cursor-pointer whitespace-nowrap rounded-full bg-iris px-6 text-sm font-medium text-white shadow-lg shadow-iris/30 transition hover:bg-iris-deep lg:flex-none">
            Cari sinyal
          </button>
          {count > 0 && (
            <Link href="/" aria-label="Hapus filter" title="Hapus filter"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-stroke hover:border-iris hover:text-accent">
              <Icon name="x" size={16} />
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}

function Select({ label, name, value, placeholder, options }: {
  label: string; name: string; value: string; placeholder: string; options: Option[];
}) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select name={name} defaultValue={value} className={`${field} cursor-pointer appearance-none pr-10`}>
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}
      </select>
      <Icon name="chevronDown" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
    </label>
  );
}
