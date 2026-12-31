"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ringkasSinyal } from "@/app/ai/actions";
import type { SummaryResult, SummaryState } from "@/lib/ai-form";
import type { Filters } from "@/lib/signals";
import { Icon } from "./icons";

const jam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/**
 * Kartu "Ringkasan AI". Meringkas sinyal yang sedang tampil (mengikuti filter dan tanggal),
 * dari seluruh tim. Server membaca ulang sinyalnya sendiri; browser hanya mengirim filter.
 */
export function AiSummary({ filters, count, scope, ready }: { filters: Filters; count: number; scope: string; ready: boolean }) {
  const [state, action] = useActionState<SummaryState, FormData>(ringkasSinyal, {});
  const result = state.result;

  return (
    <section aria-labelledby="ai-judul" className="overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-night via-night to-[#2f2a6b] text-white">
      <form action={action} className="flex flex-wrap items-center gap-4 p-5 sm:px-7">
        {Object.entries(filters).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-iris shadow-lg shadow-iris/40"><Icon name="sparkle" /></span>
        <div className="mr-auto min-w-0">
          <h2 id="ai-judul" className="font-semibold">Ringkasan AI</h2>
          <p className="text-sm text-white/65">
            {ready ? `Meringkas ${count} sinyal dari seluruh tim · ${scope}` : "AI belum diatur. Isi GROQ_API_KEY di .env.local lalu jalankan ulang server."}
          </p>
        </div>
        {ready && <SubmitButton again={Boolean(result)} count={count} />}
      </form>

      {state.message && (
        <p role="alert" className="mx-5 mb-5 flex items-start gap-2 rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-100 sm:mx-7">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          {state.message}
        </p>
      )}

      {result && <Result result={result} />}
    </section>
  );
}

function SubmitButton({ again, count }: { again: boolean; count: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending || count === 0}
      className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-ink transition hover:bg-iris-soft disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? (
        <><span className="size-4 animate-spin rounded-full border-2 border-iris border-t-transparent" />AI sedang membaca…</>
      ) : (
        <><Icon name={again ? "refresh" : "sparkle"} size={16} />{again ? "Buat ulang" : "Buat ringkasan"}</>
      )}
    </button>
  );
}

function Refs({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <Link key={id} href={`/?q=${id}#sinyal`} className="rounded-full bg-white/10 px-2 py-0.5 text-[0.7rem] tabular-nums text-white/85 transition hover:bg-iris hover:text-white">
          {id}
        </Link>
      ))}
    </span>
  );
}

function Result({ result }: { result: SummaryResult }) {
  const [copied, setCopied] = useState(false);
  const asText = [
    `Ringkasan sinyal (${result.jumlah} sinyal)`, result.ringkasan, "",
    ...result.poin.map((p) => `• ${p.judul}: ${p.isi}${p.sinyal.length ? ` (${p.sinyal.join(", ")})` : ""}`),
    ...(result.perhatian.length ? ["", "Perlu perhatian:", ...result.perhatian.map((p) => `• ${p.isi}`)] : []),
    ...(result.saran.length ? ["", "Saran tindak lanjut:", ...result.saran.map((s) => `• ${s}`)] : []),
  ].join("\n");

  return (
    <div className="border-t border-white/10 p-5 sm:p-7">
      {result.ringkasan && <p className="max-w-[75ch] text-[0.95rem] leading-relaxed text-white/90">{result.ringkasan}</p>}

      {result.poin.length > 0 && (
        <ul className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {result.poin.map((p, i) => (
            <li key={i} className="rounded-2xl bg-white/[0.07] p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-iris text-[0.7rem]">{i + 1}</span>
                {p.judul}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white/75">{p.isi}</p>
              <Refs ids={p.sinyal} />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {result.perhatian.length > 0 && (
          <div className="rounded-2xl bg-red-500/10 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-red-200"><Icon name="alert" size={16} />Perlu perhatian</p>
            <ul className="mt-2 space-y-3 text-sm text-white/80">
              {result.perhatian.map((p, i) => <li key={i}>{p.isi}<Refs ids={p.sinyal} /></li>)}
            </ul>
          </div>
        )}
        {result.saran.length > 0 && (
          <div className="rounded-2xl bg-iris/20 p-4">
            <p className="flex items-center gap-2 text-sm font-medium"><Icon name="arrowUpRight" size={16} />Saran tindak lanjut</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-white/80">
              {result.saran.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/50">
        <span className="mr-auto">
          Dibuat {jam.format(new Date(result.dibuat))} WIB dari {result.jumlah} sinyal. AI bisa keliru; periksa sinyal aslinya sebelum bertindak.
        </span>
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(asText).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}
          className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-white/80 hover:border-white/40 hover:text-white"
        >
          <Icon name={copied ? "check" : "copy"} size={14} />{copied ? "Tersalin" : "Salin ringkasan"}
        </button>
      </div>
    </div>
  );
}
