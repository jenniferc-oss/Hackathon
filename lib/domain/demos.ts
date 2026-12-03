import { addDays } from "./dates";
import type { Conference, DemoBooking, ISODate, Settings } from "./types";

/** Slot start times for one demo day, from settings. Capped at 40 like the prototype. */
export function slotTimes(s: Pick<Settings, "dayStart" | "dayEnd" | "slotMinutes">): string[] {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const step = s.slotMinutes > 0 ? s.slotMinutes : 30;
  const out: string[] = [];
  for (let t = toMin(s.dayStart || "09:00"); t <= toMin(s.dayEnd || "16:30") && out.length < 40; t += step)
    out.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  return out;
}

export function eventDays(c: Pick<Conference, "start" | "end">): ISODate[] {
  const out: ISODate[] = [];
  for (let d = c.start; d <= (c.end || c.start) && out.length < 14; d = addDays(d, 1)) out.push(d);
  return out;
}

export interface SlotCell {
  date: ISODate;
  time: string;
  station: number;
  booking?: DemoBooking;
}

/** The demo grid: every day × time × station, with any live booking in it. Cancelled bookings free the slot. */
export function demoGrid(c: Conference, bookings: readonly DemoBooking[], s: Settings): SlotCell[] {
  const live = bookings.filter((b) => b.conferenceId === c.id && b.status !== "Cancelled");
  const key = (d: string, t: string, st: number) => `${d}|${t}|${st}`;
  const byKey = new Map(live.map((b) => [key(b.date, b.time, b.station), b]));
  const out: SlotCell[] = [];
  for (const date of eventDays(c))
    for (const time of slotTimes(s))
      for (let station = 1; station <= Math.max(1, s.stations); station++)
        out.push({ date, time, station, booking: byKey.get(key(date, time, station)) });
  return out;
}

/** Two live bookings in the same day/time/station. Airtable has no unique constraint, so we check. */
export function doubleBookings(bookings: readonly DemoBooking[]): DemoBooking[][] {
  const groups = new Map<string, DemoBooking[]>();
  for (const b of bookings) {
    if (b.status === "Cancelled") continue;
    const k = `${b.conferenceId}|${b.date}|${b.time}|${b.station}`;
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}
