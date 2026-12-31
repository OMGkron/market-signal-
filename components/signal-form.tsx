"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { catatSinyal } from "@/app/catat/actions";
import { LIMITS, type Field, type FormState } from "@/lib/signal-form";
import type { Option } from "@/lib/signals";
import { Icon, Initials } from "./icons";

const ORDER: Field[] = ["sumber", "pelanggan", "catatan", "kejadian"];

const input =
  "h-12 w-full rounded-full border bg-surface px-5 text-sm text-ink transition placeholder:text-slate/70 hover:border-iris focus-visible:border-iris";
const border = (bad: boolean) => (bad ? "border-red-400" : "border-stroke");

const BLANK: Record<Field, string> = { sumber: "", pelanggan: "", catatan: "", kejadian: "" };

/**
 * Formulir tetap bekerja tanpa JavaScript: semua isian dikirim apa adanya oleh browser,
 * dan pil sumber diwarnai lewat CSS :checked. JavaScript hanya menambah pratinjau,
 * dan penghitung karakter. Pelapor diambil dari akun yang sedang masuk.
 */
export function SignalForm({ sources, submissionKey, reporter }: { sources: Option[]; submissionKey: string; reporter: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(catatSinyal, {}, "/catat");
  const [v, setV] = useState(BLANK);
  const form = useRef<HTMLFormElement>(null);
  const set = (k: Field) => (e: { target: { value: string } }) => setV((old) => ({ ...old, [k]: e.target.value }));
  const err = state.errors ?? {};
  const val = state.values ?? {};

  // Setiap jawaban server membuat ulang formulir (key) dengan isian yang tadi dikirim.
  // Samakan pratinjau dengannya, lalu bawa kursor ke isian pertama yang salah.
  useEffect(() => {
    if (!state.values) return;
    setV({ ...BLANK, ...state.values });
    const first = ORDER.find((f) => state.errors?.[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state]);

  const source = sources.find((s) => s.code === v.sumber);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      <form
        key={state.at ?? 0} ref={form} action={action} noValidate
        className="flex flex-col gap-6 rounded-3xl border border-stroke bg-surface p-5 sm:p-7"
      >
        <input type="hidden" name="submission_key" value={submissionKey} />

        <fieldset aria-describedby={err.sumber ? "sumber-err" : undefined}>
          <legend className="text-sm font-medium">Dari mana sinyal ini? <Req /></legend>
          <div className="mt-3 flex flex-wrap gap-1.5 rounded-[1.6rem] bg-night p-1.5">
            {sources.map((s) => (
              <label
                key={s.code}
                className="group flex cursor-pointer select-none items-center gap-1 rounded-full px-4 py-2 text-[0.8rem] font-medium text-white/80 transition hover:bg-white/10 hover:text-white has-checked:bg-iris has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-white"
              >
                <input
                  type="radio" name="sumber" value={s.code} defaultChecked={val.sumber === s.code}
                  onChange={set("sumber")} className="sr-only"
                />
                <span aria-hidden className="hidden group-has-checked:inline">+</span>
                {s.name}
              </label>
            ))}
          </div>
          <Err id="sumber-err" text={err.sumber} />
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <TextField
            name="pelanggan" label="Pelanggan atau tempat" required defaultValue={val.pelanggan} onChange={set("pelanggan")}
            max={LIMITS.pelanggan} placeholder="Contoh: Kedai Kopi Senja" error={err.pelanggan}
          />
          <div className="min-w-0">
            <span className="text-sm font-medium">Dicatat sebagai</span>
            <p className="mt-3 flex h-12 items-center gap-2.5 rounded-full border border-stroke bg-mute px-2 pr-5 text-sm">
              <Initials name={reporter} size={36} />
              <span className="truncate font-medium">{reporter}</span>
              <Icon name="lock" size={14} className="ml-auto shrink-0 text-slate" />
            </p>
          </div>
        </div>

        <label className="block">
          <span className="flex items-baseline justify-between gap-3 text-sm font-medium">
            <span>Apa yang Anda lihat atau dengar? <Req /></span>
            <span className={`text-xs font-normal ${v.catatan.length > LIMITS.catatan ? "text-red-500" : "text-slate"}`}>
              {v.catatan.length}/{LIMITS.catatan}
            </span>
          </span>
          <textarea
            name="catatan" defaultValue={val.catatan} onChange={set("catatan")} rows={7} required
            placeholder="Tulis apa adanya, sesuai yang dikatakan pelanggan."
            aria-invalid={Boolean(err.catatan)} aria-describedby={err.catatan ? "catatan-err" : "catatan-help"}
            className={`mt-3 w-full resize-y rounded-3xl border px-5 py-4 text-sm leading-relaxed transition placeholder:text-slate/70 hover:border-iris focus-visible:border-iris ${border(Boolean(err.catatan))}`}
          />
          {err.catatan
            ? <Err id="catatan-err" text={err.catatan} />
            : <span id="catatan-help" className="mt-1.5 block text-xs text-slate">Catatan tidak bisa diubah setelah disimpan.</span>}
        </label>

        <label className="block sm:max-w-sm">
          <span className="text-sm font-medium">Kapan kejadiannya? <span className="font-normal text-slate">(opsional, WIB)</span></span>
          <span className="relative mt-3 block">
            <input
              type="datetime-local" name="kejadian" defaultValue={val.kejadian} onChange={set("kejadian")}
              aria-invalid={Boolean(err.kejadian)} aria-describedby={err.kejadian ? "kejadian-err" : undefined}
              className={`${input} ${border(Boolean(err.kejadian))}`}
            />
          </span>
          <Err id="kejadian-err" text={err.kejadian} />
        </label>

        {state.message && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 dark:bg-red-500/15 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            <Icon name="alert" size={18} className="mt-px shrink-0" />
            {state.message}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-end gap-3 border-t border-stroke pt-5">
          <Link href="/" className="flex h-11 items-center rounded-full border border-stroke px-6 text-sm font-medium hover:border-iris hover:text-accent">
            Batal
          </Link>
          <button
            type="submit" disabled={pending}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-iris px-6 text-sm font-medium text-white shadow-lg shadow-iris/30 transition hover:bg-iris-deep disabled:cursor-wait disabled:opacity-70"
          >
            <Icon name={pending ? "clock" : "check"} size={16} />
            {pending ? "Menyimpan…" : "Simpan sinyal"}
          </button>
        </div>
      </form>

      <Preview
        source={source?.name} customer={v.pelanggan.trim()} note={v.catatan.trim()}
        reporter={reporter} when={v.kejadian}
      />
    </div>
  );
}

function Preview({ source, customer, note, reporter, when }: {
  source?: string; customer: string; note: string; reporter: string; when: string;
}) {
  const label = "text-xs text-white/75";
  const empty = "text-white/45";
  const whenText = when
    ? new Date(`${when}:00+07:00`).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB"
    : "Tidak diisi";

  return (
    <aside aria-label="Pratinjau" className="flex flex-col gap-3 rounded-[1.75rem] bg-night p-3 text-white">
      <div className="flex items-center justify-between px-2 pt-2">
        <h2 className="text-sm font-medium">Pratinjau</h2>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/80">Belum disimpan</span>
      </div>

      <article className="flex flex-col gap-5 rounded-3xl bg-gradient-to-br from-[#7466f7] via-[#6a5cf2] to-[#5446d6] p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-3xl font-medium tracking-tight"># SIG-…</span>
          <span className={`rounded-full bg-white/10 px-3 py-1 text-[0.7rem] font-medium ${source ? "text-white/85" : empty}`}>
            {source ?? "Sumber"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="min-w-0">
            <p className={label}>Pelanggan</p>
            <p className={`mt-2 truncate text-lg font-semibold tracking-tight ${customer ? "" : empty}`}>{customer || "Nama pelanggan"}</p>
          </div>
          <div className="min-w-0">
            <p className={label}>Pelapor</p>
            <div className="mt-2 flex items-center gap-2">
              {reporter ? <Initials name={reporter} size={30} /> : <span className="size-[30px] rounded-full bg-white/15" />}
              <span className={`truncate text-sm font-medium ${reporter ? "" : empty}`}>{reporter || "Nama Anda"}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white/15 p-4">
          <p className={label}>Catatan asli</p>
          <p className={`mt-2 line-clamp-6 whitespace-pre-line text-sm leading-relaxed ${note ? "" : empty}`}>
            {note || "Catatan akan tampil di sini."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-h-20 flex-col justify-between rounded-2xl border border-dashed border-white/50 p-3.5">
            <Icon name="tag" size={16} />
            <span className="text-xs font-medium">Belum dikategorikan</span>
          </div>
          <div className="flex min-h-20 flex-col justify-between rounded-2xl bg-white/15 p-3.5">
            <Icon name="calendar" size={16} />
            <span className="text-xs font-medium">{whenText}</span>
          </div>
        </div>
      </article>

      <ul className="space-y-2.5 px-2 pb-2 text-xs leading-relaxed text-white/70">
        <li className="flex gap-2"><Icon name="alert" size={14} className="mt-0.5 shrink-0" />Catatan, sumber, pelanggan, dan pelapor terkunci setelah disimpan.</li>
        <li className="flex gap-2"><Icon name="tag" size={14} className="mt-0.5 shrink-0" />Kategori diisi menyusul; sampai saat itu sinyal tampil sebagai &ldquo;Belum dikategorikan&rdquo;.</li>
        <li className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0" />Kalau penyimpanan gagal, tekan Simpan lagi. Sinyal tidak akan tercatat dua kali.</li>
      </ul>
    </aside>
  );
}

function TextField({ name, label, required, defaultValue, onChange, max, placeholder, error, autoComplete }: {
  name: Field; label: string; required?: boolean; defaultValue?: string; onChange: (e: { target: { value: string } }) => void;
  max: number; placeholder: string; error?: string; autoComplete?: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="text-sm font-medium">{label} {required && <Req />}</span>
      <input
        name={name} defaultValue={defaultValue} onChange={onChange} maxLength={max} placeholder={placeholder} required={required}
        autoComplete={autoComplete ?? "off"} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-err` : undefined}
        className={`${input} mt-3 ${border(Boolean(error))}`}
      />
      <Err id={`${name}-err`} text={error} />
    </label>
  );
}

function Req() {
  return <span className="text-red-500" aria-label="wajib">*</span>;
}

function Err({ id, text }: { id: string; text?: string }) {
  return text ? <span id={id} className="mt-1.5 block text-xs text-red-600 dark:text-red-400">{text}</span> : null;
}
