import type { ISODate } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Feb 4" — locale-independent so server and client render the same string. */
export function fmtDate(d?: ISODate | null): string {
  if (!d) return "—";
  const [, m, day] = d.split("-").map(Number);
  return `${MONTHS[m - 1]} ${day}`;
}

export function fmtDateYear(d?: ISODate | null): string {
  return d ? `${fmtDate(d)}, ${d.slice(0, 4)}` : "—";
}

export function money(n?: number | null): string {
  return "$" + Math.round(n ?? 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function tLabel(n: number | null): string {
  return n == null ? "" : n <= 0 ? `T${n}` : `T+${n}`;
}

/** 0.25 → "25%"; null → "—". */
export function pct(v: number | null | undefined, digits = 0): string {
  return v == null ? "—" : `${(v * 100).toFixed(digits)}%`;
}

/** 1.25 → "1.3×"; null → "—". */
export function times(v: number | null | undefined): string {
  return v == null ? "—" : `${v.toFixed(1)}×`;
}

/** "2027-02-28" → "Feb 2027". */
export function monthYear(d: ISODate): string {
  const [y, m] = d.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}
