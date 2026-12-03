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
