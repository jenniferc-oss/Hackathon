import type { ISODate } from "./types";

const DAY = 86_400_000;

function parse(d: ISODate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`Not an ISO date: ${d}`);
  return Date.UTC(+m[1], +m[2] - 1, +m[3]);
}

function format(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Calendar-day arithmetic in UTC, so results never shift with the server's time zone. */
export function addDays(d: ISODate, n: number): ISODate {
  return format(parse(d) + n * DAY);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((parse(b) - parse(a)) / DAY);
}

/** Today's date in the team's time zone. */
export function todayIn(timeZone = "America/Toronto", now = new Date()): ISODate {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
