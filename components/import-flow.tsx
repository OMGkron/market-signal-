"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { bacaFile, simpanImpor } from "@/app/ai/actions";
import type { Candidate, ImportState } from "@/lib/ai-form";
import { LIMITS } from "@/lib/signal-form";
import type { Option } from "@/lib/signals";
import { Icon } from "./icons";

const field =
  "w-full rounded-2xl border bg-white px-4 text-sm text-ink transition placeholder:text-slate/70 hover:border-iris focus-visible:border-iris";

/**
 * Impor sinyal dari file, dua langkah:
 * 1. Unggah file -> AI memisahkan temuan menjadi calon sinyal (belum disimpan).
 * 2. Pengguna meninjau, mengubah, atau membuang calon, lalu menyimpan yang dicentang.
 */
export function ImportFlow({ sources, accept, ready, today }: { sources: Option[]; accept: string; ready: boolean; today: string }) {
  const [read, readAction] = useActionState<ImportState, FormData>(bacaFile, {}, "/impor");
  const [save, saveAction] = useActionState<ImportState, FormData>(simpanImpor, {}, "/impor");
  const [closedAt, setClosedAt] = useState(0);
  const current = (save.at ?? 0) > (read.at ?? 0) ? save : read;
  const reviewing = Boolean(current.candidates?.length) && current.at !== closedAt;

  if (reviewing) {
    return (
      <Review
        key={current.at} state={current} sources={sources} action={saveAction} today={today}
        onCancel={() => setClosedAt(current.at ?? 0)}
      />
    );
  }
  return <Upload key={read.at ?? 0} state={current.candidates ? {} : current} sources={sources} accept={accept} ready={ready} action={readAction} />;
}

function Upload({ state, sources, accept, ready, action }: {
  state: ImportState; sources: Option[]; accept: string; ready: boolean; action: (f: FormData) => void;
}) {
  const [name, setName] = useState("");
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <form action={action} className="flex flex-col gap-5 rounded-3xl border border-stroke bg-white p-5 sm:p-7">
        {state.message && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
            <Icon name="alert" size={18} className="mt-0.5 shrink-0" />{state.message}
          </p>
        )}

        <label className="group relative flex min-h-52 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-stroke bg-canvas/50 p-6 text-center transition hover:border-iris has-focus-visible:border-iris">
          <span className="grid size-14 place-items-center rounded-2xl bg-iris-soft text-iris transition group-hover:bg-iris group-hover:text-white"><Icon name="upload" size={24} /></span>
          <span className="text-sm font-medium">{name || "Pilih file atau tarik ke sini"}</span>
          <span className="text-xs text-slate">Excel (.xlsx), CSV, PDF berisi teks, Word (.docx), atau teks/ekspor chat WhatsApp (.txt). Paling besar 4 MB.</span>
          <input
            type="file" name="file" accept={accept} required
            onChange={(e) => setName(e.target.files?.[0]?.name ?? "")}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        <label className="block text-sm font-medium">
          Sumber utama file ini
          <span className="mt-0.5 block text-xs font-normal text-slate">Dipakai bila AI tidak bisa menentukan sumber sebuah sinyal. Bisa diubah per sinyal saat ditinjau.</span>
          <span className="relative mt-2 block">
            <select name="sumber" required defaultValue="" className={`${field} h-12 cursor-pointer appearance-none border-stroke pr-10`}>
              <option value="" disabled>Pilih sumber</option>
              {sources.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
            <Icon name="chevronDown" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
          </span>
        </label>

        <ReadButton ready={ready} />
      </form>

      <aside className="rounded-3xl bg-night p-5 text-sm text-white/75 sm:p-7">
        <p className="flex items-center gap-2 font-medium text-white"><Icon name="sparkle" size={16} />Cara kerjanya</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed">
          <li>AI (Groq) membaca isi file dan memisahkan setiap temuan pasar menjadi satu sinyal. Catatannya dikutip apa adanya dari file.</li>
          <li>Anda meninjau hasilnya: ubah, buang yang salah, lalu simpan. Belum ada yang masuk bank sinyal sebelum Anda menekan Simpan.</li>
          <li>Sinyal tersimpan atas nama Anda dan langsung terlihat oleh tim.</li>
        </ol>
        <p className="mt-4 rounded-2xl bg-white/[0.07] p-3 text-xs leading-relaxed">
          Isi file dikirim ke layanan Groq untuk dibaca. Jangan unggah file berisi kata sandi, nomor rekening, atau data pribadi yang tidak perlu.
          File panjang hanya dibaca sekitar 15.000 karakter pertama; pecah file besar menjadi beberapa bagian.
        </p>
      </aside>
    </div>
  );
}

function ReadButton({ ready }: { ready: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        disabled={pending || !ready}
        className="flex h-12 cursor-pointer items-center gap-2 rounded-full bg-iris px-7 text-sm font-medium text-white shadow-lg shadow-iris/30 transition hover:bg-iris-deep disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Icon name="sparkle" size={16} />}
        {pending ? "AI sedang membaca file…" : "Baca dengan AI"}
      </button>
      <span className="text-xs text-slate" aria-live="polite">
        {!ready ? "AI belum diatur: isi GROQ_API_KEY di .env.local." : pending ? "Biasanya 10–30 detik." : ""}
      </span>
    </div>
  );
}

function Review({ state, sources, action, today, onCancel }: {
  state: ImportState; sources: Option[]; action: (f: FormData) => void; today: string; onCancel: () => void;
}) {
  const candidates = state.candidates ?? [];
  const form = useRef<HTMLFormElement>(null);
  const [count, setCount] = useState(candidates.filter((c) => c.pilih).length);
  const recount = () => setCount(form.current?.querySelectorAll('input[name^="pilih_"]:checked').length ?? 0);
  const setAll = (on: boolean) => {
    form.current?.querySelectorAll<HTMLInputElement>('input[name^="pilih_"]').forEach((c) => (c.checked = on));
    recount();
  };
  const dupes = candidates.filter((c) => c.mirip).length;

  return (
    <form ref={form} action={action} onChange={recount} className="flex flex-col gap-4">
      <input type="hidden" name="run" value={state.run} />
      <input type="hidden" name="file_name" value={state.fileName} />

      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-stroke bg-white p-5">
        <span className="grid size-11 place-items-center rounded-2xl bg-iris-soft text-iris"><Icon name="doc" /></span>
        <div className="mr-auto min-w-0">
          <p className="font-semibold">{candidates.length} calon sinyal dari <span className="break-all">{state.fileName}</span></p>
          <p className="text-sm text-slate">Periksa dan ubah bila perlu. Hanya yang dicentang yang disimpan.</p>
        </div>
        <button type="button" onClick={() => setAll(true)} className="rounded-full border border-stroke px-4 py-2 text-xs hover:border-iris hover:text-iris">Centang semua</button>
        <button type="button" onClick={() => setAll(false)} className="rounded-full border border-stroke px-4 py-2 text-xs hover:border-iris hover:text-iris">Kosongkan</button>
      </div>

      {(state.message || state.truncated || state.aiNote || dupes > 0) && (
        <div className="space-y-2 text-sm">
          {state.message && <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-red-700"><Icon name="alert" size={18} className="mt-0.5 shrink-0" />{state.message}</p>}
          {state.truncated && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-amber-800">File ini panjang; hanya bagian awal (sekitar 15.000 karakter) yang dibaca AI. Pecah file untuk membaca sisanya.</p>}
          {dupes > 0 && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-amber-800">{dupes} catatan sama persis dengan sinyal yang sudah ada, jadi tidak dicentang.</p>}
          {state.aiNote && <p className="flex items-start gap-2 rounded-2xl bg-iris-soft px-4 py-3 text-iris-deep"><Icon name="sparkle" size={16} className="mt-0.5 shrink-0" />{state.aiNote}</p>}
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {candidates.map((c, n) => <Row key={c.i} c={c} n={n + 1} sources={sources} error={state.errors?.[c.i]} today={today} />)}
      </ol>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-full bg-night p-2 pl-6 text-sm text-white shadow-2xl shadow-ink/30">
        <span className="mr-auto">{count} dari {candidates.length} sinyal dicentang</span>
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2.5 text-white/75 hover:bg-white/10 hover:text-white">Baca file lain</button>
        <SaveButton count={count} />
      </div>
    </form>
  );
}

function SaveButton({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending || count === 0}
      className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-iris px-6 font-medium transition hover:bg-iris-deep disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Icon name="check" size={16} />}
      {pending ? "Menyimpan…" : `Simpan ${count} sinyal`}
    </button>
  );
}

function Row({ c, n, sources, error, today }: { c: Candidate; n: number; sources: Option[]; error?: string; today: string }) {
  const id = `calon-${c.i}`;
  return (
    <li className={`rounded-3xl border bg-white p-4 transition has-[.pilih:not(:checked)]:opacity-55 sm:p-5 ${error ? "border-red-400" : "border-stroke"}`}>
      <input type="hidden" name="baris" value={c.i} />
      <input type="hidden" name={`mirip_${c.i}`} value={c.mirip ? "1" : "0"} />
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" name={`pilih_${c.i}`} value="1" defaultChecked={c.pilih} className="pilih size-5 cursor-pointer accent-iris" />
          Sinyal {n}
        </label>
        {c.mirip && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs text-amber-800">Mungkin sudah ada</span>}
        {error && <span role="alert" className="ml-auto text-xs font-medium text-red-600">{error}</span>}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,11rem)]">
        <label className="text-xs text-slate">
          Pelanggan / tempat
          <input name={`pelanggan_${c.i}`} defaultValue={c.pelanggan} maxLength={LIMITS.pelanggan} className={`${field} mt-1 h-11 border-stroke`} />
        </label>
        <label className="text-xs text-slate">
          Sumber
          <span className="relative mt-1 block">
            <select name={`sumber_${c.i}`} defaultValue={c.sumber} className={`${field} h-11 cursor-pointer appearance-none border-stroke pr-10`}>
              {sources.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
            <Icon name="chevronDown" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
          </span>
        </label>
        <label className="text-xs text-slate">
          Tanggal kejadian
          <input type="date" name={`tanggal_${c.i}`} defaultValue={c.tanggal} max={today} className={`${field} mt-1 h-11 border-stroke`} />
        </label>
      </div>
      <label htmlFor={id} className="mt-3 block text-xs text-slate">Catatan asli</label>
      <textarea
        id={id} name={`catatan_${c.i}`} defaultValue={c.catatan} maxLength={LIMITS.catatan} rows={3}
        className={`${field} mt-1 resize-y border-stroke py-3 leading-relaxed`}
      />
    </li>
  );
}
