"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { circleButton, Icon } from "./icons";

type Notice = { id: string; signal_no: string; customer_name: string; reporter_name: string; source_name: string };

const POLL_MS = 15_000;
const SOUND_KEY = "stigmergy:bunyi";

/**
 * Lonceng di bilah atas. Memeriksa sinyal baru setiap 15 detik; jika ada dari rekan,
 * membunyikan notifikasi, menampilkan pemberitahuan, dan memperbarui daftar.
 * Bunyi dibuat dengan Web Audio, jadi tidak perlu berkas suara.
 */
export function SignalNotifier() {
  const router = useRouter();
  const pathname = usePathname();
  const [soundOn, setSoundOn] = useState(true);
  const [notice, setNotice] = useState<{ items: Notice[]; at: number } | null>(null);
  const [unseen, setUnseen] = useState(0);
  const [needsTap, setNeedsTap] = useState(false);
  const latest = useRef<string | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const soundRef = useRef(soundOn);
  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  // Pilihan bunyi diingat di perangkat ini.
  useEffect(() => {
    if (localStorage.getItem(SOUND_KEY) === "mati") setSoundOn(false);
  }, []);

  // Browser hanya mengizinkan suara setelah pengguna berinteraksi dengan halaman.
  const unlock = useCallback(() => {
    if (!audio.current) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audio.current = new Ctx();
    }
    if (audio.current.state === "suspended") void audio.current.resume();
    setNeedsTap(false);
    return audio.current;
  }, []);

  useEffect(() => {
    const onGesture = () => unlock();
    window.addEventListener("pointerdown", onGesture, { once: true });
    window.addEventListener("keydown", onGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
    };
  }, [unlock]);

  const chime = useCallback(() => {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") {
      setNeedsTap(true);
      return;
    }
    // Dua nada naik (E6 lalu A6), lembut dan singkat.
    const start = ctx.currentTime + 0.02;
    [1318.5, 1760].forEach((freq, i) => {
      const t = start + i * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }, []);

  // Pemeriksaan berkala.
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const check = async () => {
      if (navigator.onLine !== false) {
        try {
          const q = latest.current === null ? "" : `?sejak=${latest.current}`;
          const res = await fetch(`/api/sinyal/baru${q}`, { cache: "no-store" });
          if (res.ok) {
            const data: { latestId: string; signals: Notice[] } = await res.json();
            const first = latest.current === null;
            latest.current = data.latestId;
            if (!first && data.signals.length > 0 && !stopped) {
              setNotice({ items: data.signals, at: Date.now() });
              if (document.hidden) setUnseen((n) => n + data.signals.length);
              if (soundRef.current) chime();
              if (pathname === "/") router.refresh();
            }
          }
        } catch {
          // Jaringan putus sebentar: coba lagi di putaran berikutnya.
        }
      }
      if (!stopped) timer = setTimeout(check, POLL_MS);
    };
    void check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [chime, pathname, router]);

  // Jumlah sinyal yang belum dilihat tampil di judul tab saat tab tidak dibuka.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = unseen > 0 ? `(${unseen}) ${base}` : base;
    const onVisible = () => !document.hidden && setUnseen(0);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [unseen]);

  // Pemberitahuan hilang sendiri setelah 10 detik.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 10_000);
    return () => clearTimeout(t);
  }, [notice]);

  const toggle = () => {
    const next = !soundOn;
    setSoundOn(next);
    localStorage.setItem(SOUND_KEY, next ? "nyala" : "mati");
    if (next && unlock()) chime(); // contoh bunyi saat dinyalakan
  };

  const first = notice?.items[0];
  return (
    <>
      <button
        type="button" onClick={toggle} aria-pressed={soundOn}
        aria-label={soundOn ? "Bunyi notifikasi sinyal baru: nyala. Klik untuk mematikan" : "Bunyi notifikasi sinyal baru: mati. Klik untuk menyalakan"}
        title={soundOn ? "Bunyi notifikasi: nyala" : "Bunyi notifikasi: mati"}
        className={`${circleButton} relative cursor-pointer ${soundOn ? "" : "text-slate"}`}
      >
        <Icon name={soundOn ? "bell" : "bellOff"} />
        {(notice || unseen > 0) && <span className="absolute right-2.5 top-2 size-2 rounded-full bg-red-500 ring-2 ring-surface" />}
      </button>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-4 z-50 flex justify-end sm:inset-x-6">
        {first && notice && (
          <div key={notice.at} role="status"
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-3xl bg-night p-4 text-white shadow-2xl shadow-night/30">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#8a7dff] to-iris"><Icon name="bell" size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {notice.items.length > 1 ? `${notice.items.length} sinyal baru` : `Sinyal baru ${first.signal_no}`}
              </p>
              <p className="mt-0.5 truncate text-xs text-white/70">
                {first.reporter_name} · {first.customer_name} · {first.source_name}
              </p>
              {needsTap && soundOn && (
                <p className="mt-1 text-[0.7rem] text-amber-200">Klik di mana saja pada halaman agar bunyi bisa diputar.</p>
              )}
              <div className="mt-3 flex gap-2">
                {pathname === "/" ? (
                  <a href="#sinyal" onClick={() => setNotice(null)} className="rounded-full bg-white px-4 py-1.5 text-xs font-medium text-night hover:bg-white/85">Lihat</a>
                ) : (
                  <a href="/#sinyal" className="rounded-full bg-white px-4 py-1.5 text-xs font-medium text-night hover:bg-white/85">Lihat</a>
                )}
                <button type="button" onClick={() => setNotice(null)} className="cursor-pointer rounded-full border border-white/30 px-4 py-1.5 text-xs font-medium hover:bg-white/10">Tutup</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
