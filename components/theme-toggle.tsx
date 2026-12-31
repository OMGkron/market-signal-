"use client";

import { THEME_KEY } from "@/lib/theme";
import { circleButton, Icon } from "./icons";

/** Tombol mode gelap/terang. Ikonnya dipilih lewat CSS, jadi tidak perlu state. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Penyimpanan diblokir browser: tema tetap berganti sampai halaman dimuat ulang.
    }
  }

  return (
    <button type="button" onClick={toggle} aria-label="Ganti mode gelap atau terang" title="Ganti mode gelap atau terang"
      className={`${circleButton} cursor-pointer ${className}`}>
      <Icon name="moon" className="dark:hidden" />
      <Icon name="sun" className="hidden dark:block" />
    </button>
  );
}
