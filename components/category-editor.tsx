"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { kategorikanSinyal, sarankanKategori, type CategoryState } from "@/app/sinyal/actions";
import type { Option } from "@/lib/signals";
import { Icon } from "./icons";

/**
 * Pemilih kategori di kartu detail sinyal. Boleh lebih dari satu kategori;
 * tanpa centang = kembali "Belum dikategorikan". "Sarankan AI" hanya mencentang
 * pilihan, yang menyimpan tetap pengguna.
 */
export function CategoryEditor({ signalId, current, categories, aiReady, onDone }: {
  signalId: string; current: string[]; categories: Option[]; aiReady: boolean; onDone: () => void;
}) {
  const [state, action] = useActionState<CategoryState, FormData>(kategorikanSinyal, {});
  const [chosen, setChosen] = useState(() => new Set(current));
  const [hint, setHint] = useState<{ text: string; bad?: boolean } | null>(null);
  const [asking, startAsk] = useTransition();

  // Tersimpan: tutup editor. Daftar sudah diperbarui oleh server (revalidatePath).
  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);

  const toggle = (code: string) =>
    setChosen((old) => {
      const next = new Set(old);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  const ask = () =>
    startAsk(async () => {
      setHint(null);
      const res = await sarankanKategori(signalId);
      if (res.message) return setHint({ text: res.message, bad: true });
      if (res.codes?.length) setChosen(new Set(res.codes));
      setHint({ text: res.reason ? `Saran AI: ${res.reason}` : "Saran AI sudah dicentang. Periksa lalu simpan." });
    });

  return (
    <form action={action} aria-label="Pilih kategori" className="rounded-2xl bg-night/40 p-4">
      <input type="hidden" name="id" value={signalId} />
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-medium">Pilih kategori <span className="font-normal text-white/70">(boleh lebih dari satu)</span></p>
        {aiReady && (
          <button
            type="button" onClick={ask} disabled={asking}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/40 px-4 text-xs font-medium transition hover:bg-white/10 disabled:cursor-wait disabled:opacity-70"
          >
            {asking ? <span className="size-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Icon name="sparkle" size={14} />}
            {asking ? "AI membaca catatan…" : "Sarankan AI"}
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {categories.map((c) => (
          <label
            key={c.code}
            className="flex min-h-14 cursor-pointer select-none items-center gap-2 rounded-2xl border border-white/30 px-3 py-2.5 text-sm transition hover:bg-white/10 has-checked:border-white has-checked:bg-white has-checked:text-iris-deep has-focus-visible:outline-2 has-focus-visible:outline-white"
          >
            <input
              type="checkbox" name="kategori" value={c.code} checked={chosen.has(c.code)} onChange={() => toggle(c.code)}
              className="sr-only"
            />
            <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-md border ${chosen.has(c.code) ? "border-iris bg-iris text-white" : "border-white/60"}`}>
              {chosen.has(c.code) && <Icon name="check" size={13} />}
            </span>
            <span className="font-medium">{c.name}</span>
          </label>
        ))}
      </div>

      {(hint || state.message) && (
        <p role={hint?.bad || state.message ? "alert" : "status"} className={`mt-3 text-xs ${hint?.bad || state.message ? "text-red-100" : "text-white/85"}`}>
          {state.message ?? hint?.text}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-auto text-xs text-white/70">
          {chosen.size ? `${chosen.size} kategori dipilih` : "Tanpa kategori: tetap \"Belum dikategorikan\""}
        </span>
        <button type="button" onClick={onDone} className="h-10 cursor-pointer rounded-full px-4 text-sm text-white/85 hover:bg-white/10">Batal</button>
        <SaveButton />
      </div>
    </form>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-night transition hover:bg-white/85 disabled:cursor-wait disabled:opacity-70"
    >
      <Icon name="check" size={15} />
      {pending ? "Menyimpan…" : "Simpan kategori"}
    </button>
  );
}
