"use client";

import { useCallback, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { hapusSinyal } from "@/app/sinyal/actions";
import type { Option } from "@/lib/signals";
import { CategoryEditor } from "./category-editor";
import { Icon, Initials } from "./icons";

/** Satu sinyal, dengan waktu yang sudah diformat di server agar tidak berbeda saat hidrasi. */
export type SignalView = {
  id: string;
  signal_no: string;
  customer_name: string;
  original_note: string;
  reporter_name: string;
  source_name: string;
  categories: { code: string; label: string }[];
  attachment_count: number;
  iso: string;
  waktu: string;
  tanggal: string;
  jam: string;
  /** Sinyal ini dicatat oleh pengguna yang sedang masuk (hanya dia yang boleh menghapus). */
  mine: boolean;
};

type Tab = "semua" | "belum" | "lampiran";
const UNCATEGORIZED = "belum-dikategorikan";
const isUncategorized = (s: SignalView) => s.categories.some((c) => c.code === UNCATEGORIZED);

export function SignalList({ signals, title, categories, aiReady }: {
  signals: SignalView[]; title: string; categories: Option[]; aiReady: boolean;
}) {
  const [tab, setTab] = useState<Tab>("semua");
  const [selectedId, setSelectedId] = useState(signals[0]?.id);
  const detail = useRef<HTMLElement>(null);

  const visible = signals.filter((s) => tab === "semua" || (tab === "belum" ? isUncategorized(s) : s.attachment_count > 0));
  const selected = visible.find((s) => s.id === selectedId) ?? visible[0];
  const counts = { belum: signals.filter(isUncategorized).length, lampiran: signals.filter((s) => s.attachment_count > 0).length };

  const select = (id: string) => {
    setSelectedId(id);
    // Di layar sempit detail ada di bawah daftar: bawa pengguna ke sana.
    if (!window.matchMedia("(min-width: 64rem)").matches) detail.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="sinyal" aria-label="Daftar sinyal" className="relative scroll-mt-4 rounded-[1.75rem] bg-night p-3 pt-16 text-white lg:pt-3">
      <Tabs tab={tab} setTab={setTab} counts={counts} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(18rem,24rem)_1fr]">
        <div className="min-w-0 px-2 py-2">
          <div className="mb-3 flex items-center justify-between lg:pt-2">
            <h2 className="text-sm font-medium">{title}</h2>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/80">{visible.length}</span>
          </div>
          {visible.length === 0 ? (
            <p className="rounded-2xl bg-night-2 p-5 text-sm text-white/70">Tidak ada sinyal di tab ini.</p>
          ) : (
            <ul className="-mx-2 max-h-[26rem] space-y-1 overflow-y-auto px-2">
              {visible.map((s) => {
                const on = s.id === selected?.id;
                return (
                  <li key={s.id}>
                    <button
                      type="button" onClick={() => select(s.id)} aria-pressed={on}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2.5 text-left transition ${
                        on ? "bg-gradient-to-r from-iris to-[#7d70ff] shadow-lg shadow-iris/30" : "hover:bg-night-2"
                      }`}
                    >
                      <Initials name={s.customer_name} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium"># {s.signal_no}</span>
                        <span className={`block truncate text-xs ${on ? "text-white/80" : "text-white/55"}`}>{s.customer_name}</span>
                      </span>
                      <span className={`max-w-24 shrink-0 truncate rounded-full px-3 py-1 text-[0.7rem] font-medium ${on ? "bg-white text-night" : "bg-white/8 text-white/80"}`}>
                        {s.source_name}
                      </span>
                      <span className="w-14 shrink-0 text-right leading-tight">
                        <span className="block text-sm font-medium">{s.tanggal}</span>
                        <span className={`block text-[0.7rem] ${on ? "text-white/80" : "text-white/55"}`}>{s.jam}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <div className="hidden justify-end gap-1 px-1 pt-1 lg:flex">
            <a href="#filter" aria-label="Ke filter" className="grid size-8 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"><Icon name="sliders" size={16} /></a>
            <a href="#ringkasan" aria-label="Ke ringkasan" className="grid size-8 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"><Icon name="more" size={16} /></a>
          </div>
          {selected && <Detail key={selected.id} ref={detail} s={selected} categories={categories} aiReady={aiReady} />}
        </div>
      </div>
    </section>
  );
}

function Tabs({ tab, setTab, counts }: { tab: Tab; setTab: (t: Tab) => void; counts: { belum: number; lampiran: number } }) {
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "semua", label: "Semua sinyal" },
    { id: "belum", label: "Belum dikategorikan", count: counts.belum },
    { id: "lampiran", label: "Ada lampiran", count: counts.lampiran },
  ];
  return (
    // Takik putih yang memotong tepi atas panel gelap; dua span menggambar lengkungan dalamnya.
    <div className="absolute left-1/2 top-0 z-10 max-w-[calc(100%-2.5rem)] -translate-x-1/2 rounded-b-[1.4rem] bg-surface px-2 pb-2 lg:left-[calc(24rem+0.75rem)]">
      <span aria-hidden className="absolute -left-5 top-0 size-5 bg-[radial-gradient(circle_at_0_100%,transparent_1.25rem,var(--color-surface)_1.3rem)]" />
      <span aria-hidden className="absolute -right-5 top-0 size-5 bg-[radial-gradient(circle_at_100%_100%,transparent_1.25rem,var(--color-surface)_1.3rem)]" />
      <div role="tablist" aria-label="Saring daftar" className="flex gap-1 overflow-x-auto rounded-full bg-mute p-1 [scrollbar-width:none]">
        {tabs.map((t) => {
          const on = tab === t.id;
          return (
            <button
              key={t.id} role="tab" type="button" aria-selected={on} onClick={() => setTab(t.id)}
              className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium transition sm:px-4 ${
                on ? "bg-iris text-white shadow-md" : "text-ink hover:bg-surface"
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={`grid size-5 place-items-center rounded-full text-[0.65rem] ${on ? "bg-white text-iris" : "bg-surface text-ink"}`}>{t.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Detail({ s, ref, categories, aiReady }: {
  s: SignalView; ref: React.Ref<HTMLElement>; categories: Option[]; aiReady: boolean;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const closeEditor = useCallback(() => setEditing(false), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(s.original_note);
      setCopied(s.id);
    } catch {
      setCopied(null);
    }
  };
  const label = "text-xs text-white/75";

  return (
    <article
      ref={ref} aria-label={`Sinyal ${s.signal_no}`}
      className="flex flex-1 scroll-mt-4 flex-col gap-5 rounded-3xl bg-gradient-to-br from-[#7466f7] via-[#6a5cf2] to-[#5446d6] p-5"
    >
      <div className="grid gap-5 sm:grid-cols-[1.3fr_1fr_1fr]">
        <div className="min-w-0">
          <p className={label}>Detail sinyal</p>
          <p className="mt-2 flex flex-wrap items-center gap-3">
            <span className="text-3xl font-medium tracking-tight"># {s.signal_no}</span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-[0.7rem] font-medium text-white/85">{s.source_name}</span>
          </p>
        </div>
        <div className="min-w-0">
          <p className={label}>Pelanggan</p>
          <p className="mt-3 truncate text-xl font-semibold tracking-tight">{s.customer_name}</p>
        </div>
        <div className="min-w-0">
          <p className={label}>Pelapor</p>
          <div className="mt-2 flex items-center gap-2.5">
            <Initials name={s.reporter_name} />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-medium">{s.reporter_name}</span>
              <span className="block text-xs text-white/75">Tim Semeru</span>
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white/15 p-4">
        <p className={label}>Catatan asli</p>
        <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-line leading-relaxed">{s.original_note}</p>
      </div>

      {editing ? (
        <CategoryEditor
          signalId={s.id} categories={categories} aiReady={aiReady} onDone={closeEditor}
          current={s.categories.map((c) => c.code).filter((c) => c !== UNCATEGORIZED)}
        />
      ) : (
        <ul aria-label="Kategori" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {s.categories.map((c) => {
            const none = c.code === UNCATEGORIZED;
            return (
              <li key={c.code}>
                <button
                  type="button" onClick={() => setEditing(true)}
                  title={none ? "Kategorikan sinyal ini" : "Ubah kategori"}
                  className={`relative flex min-h-24 w-full cursor-pointer flex-col justify-between rounded-2xl p-4 text-left transition ${
                    none ? "border border-dashed border-white/50 hover:border-white hover:bg-white/10" : "bg-white/15 hover:bg-white/25"
                  }`}
                >
                  <Icon name={none ? "plus" : "tag"} size={18} />
                  <Icon name="arrowUpRight" size={16} className="absolute right-3.5 top-4 text-white/80" />
                  <span className="text-sm font-medium">{none ? "Kategorikan sekarang" : c.label}</span>
                  {none && <span className="text-xs text-white/70">Belum dikategorikan</span>}
                </button>
              </li>
            );
          })}
          {!s.categories.some((c) => c.code === UNCATEGORIZED) && s.categories.length < categories.length && (
            <li>
              <button
                type="button" onClick={() => setEditing(true)}
                className="flex min-h-24 w-full cursor-pointer flex-col justify-between rounded-2xl border border-dashed border-white/40 p-4 text-left text-white/80 transition hover:border-white hover:bg-white/10 hover:text-white"
              >
                <Icon name="plus" size={18} />
                <span className="text-sm font-medium">Ubah kategori</span>
              </button>
            </li>
          )}
        </ul>
      )}

      {confirming && (
        <form action={hapusSinyal} role="alertdialog" aria-labelledby={`hapus-${s.id}`}
          className="flex flex-wrap items-center gap-3 rounded-2xl bg-night/70 p-4">
          <input type="hidden" name="id" value={s.id} />
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-red-500/25 text-red-200"><Icon name="trash" size={17} /></span>
          <span className="mr-auto min-w-0 text-sm">
            <strong id={`hapus-${s.id}`} className="block font-semibold">Hapus sinyal {s.signal_no}?</strong>
            <span className="text-xs text-white/70">Sinyal hilang dari daftar tim. Anda masih bisa membatalkannya setelah ini.</span>
          </span>
          <button type="button" onClick={() => setConfirming(false)} autoFocus
            className="h-10 cursor-pointer rounded-full border border-white/40 px-5 text-sm font-medium hover:bg-white/10">
            Batal
          </button>
          <DeleteButton />
        </form>
      )}

      <footer className="mt-auto flex flex-wrap items-end gap-x-10 gap-y-4 border-t border-white/20 pt-4">
        <Fact label="Dicatat" value={`${s.waktu} WIB`} />
        <Fact label="Kategori" value={`${s.categories.filter((c) => c.code !== UNCATEGORIZED).length}`} />
        <Fact label="Lampiran" value={s.attachment_count > 0 ? `${s.attachment_count} berkas` : "Tidak ada"} />
        <div className="ml-auto flex items-center gap-2">
          {s.mine && !confirming && (
            <button
              type="button" onClick={() => setConfirming(true)} aria-label="Hapus sinyal ini" title="Hapus sinyal ini"
              className="grid size-10 cursor-pointer place-items-center rounded-full border border-white/40 transition hover:border-red-300 hover:bg-red-500/20"
            >
              <Icon name="trash" size={16} />
            </button>
          )}
          <button
            type="button" onClick={copy}
            className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-6 text-sm font-medium text-night transition hover:bg-white/85"
          >
            <Icon name={copied === s.id ? "check" : "copy"} size={16} />
            {copied === s.id ? "Tersalin" : "Salin catatan"}
          </button>
        </div>
      </footer>
    </article>
  );
}

function DeleteButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}
      className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-red-500 px-5 text-sm font-medium text-white transition hover:bg-red-600 disabled:cursor-wait disabled:opacity-70">
      <Icon name="trash" size={15} />
      {pending ? "Menghapus…" : "Ya, hapus"}
    </button>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-white/75">{label}</p>
      <p className="mt-1 text-lg font-medium">{value}</p>
    </div>
  );
}
