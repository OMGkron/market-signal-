// Tanggal untuk filter "lihat data lama". Semua tanggal berupa "yyyy-mm-dd" menurut WIB.

const DAY = 86_400_000;
const wibDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }); // yyyy-mm-dd

/** Hari ini menurut WIB. */
export function todayWib(now = new Date()) {
  return wibDay.format(now);
}

/** Geser tanggal "yyyy-mm-dd" sebanyak `days` hari. */
export function shiftDay(day: string, days: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Tanggal yang sah ("yyyy-mm-dd" yang benar-benar ada), atau "" bila tidak. */
export function cleanDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value) return "";
  return value < "2000-01-01" ? "" : value;
}

/** Rapikan rentang: buang tanggal tidak sah, tukar bila terbalik. */
export function cleanRange(dari: string, sampai: string) {
  let a = cleanDay(dari);
  let b = cleanDay(sampai);
  if (a && b && a > b) [a, b] = [b, a];
  return { dari: a, sampai: b };
}

const long = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const short = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

/** Label rentang, mis. "1 – 15 Des 2026", "sejak 3 Nov 2026", "12 Des 2026". */
export function rangeLabel(dari: string, sampai: string) {
  if (!dari && !sampai) return "";
  if (dari && !sampai) return `sejak ${long.format(asDate(dari))}`;
  if (!dari && sampai) return `sampai ${long.format(asDate(sampai))}`;
  if (dari === sampai) return long.format(asDate(dari));
  const sameYear = dari.slice(0, 4) === sampai.slice(0, 4);
  return `${(sameYear ? short : long).format(asDate(dari))} – ${long.format(asDate(sampai))}`;
}
