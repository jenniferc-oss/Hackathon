// Marketing opportunities (conferences, roadshows, other opportunities), promo sends and media consent.
// Ported from the prototype's events, roadshows, opps, promo and consent tabs.
import { addDays } from "./dates";
import { PROMO_SCHEDULE } from "./templates";
import type { Conference, ConsentRecord, Dataset, EventKind, ISODate, SocialPost } from "./types";

export const KIND_LABEL: Record<EventKind, string> = { Conference: "Conference", Roadshow: "Roadshow", Opportunity: "Other opportunity" };
export const kindOf = (c: Pick<Conference, "kind">): EventKind => c.kind ?? "Conference";
export const isLive = (c: Pick<Conference, "end" | "status">, today: ISODate) => c.end >= today && c.status !== "Done";

/** Events of one kind by start date, split into upcoming and past. */
export function splitByKind(all: readonly Conference[], kind: EventKind, today: ISODate) {
  const list = all.filter((c) => kindOf(c) === kind).sort((a, b) => (a.start < b.start ? -1 : 1));
  const upcoming = list.filter((c) => isLive(c, today));
  return { list, upcoming, past: list.filter((c) => !upcoming.includes(c)) };
}

/** The counts shown on every event card. */
export function eventStats(c: Conference, d: Pick<Dataset, "tasks" | "bookings" | "leads" | "devices">) {
  return {
    openTasks: d.tasks.filter((t) => t.conferenceId === c.id && !t.done).length,
    demos: d.bookings.filter((b) => b.conferenceId === c.id && b.status !== "Cancelled").length,
    leads: d.leads.filter((l) => l.conferenceId === c.id).length,
    devices: d.devices.filter((x) => x.bookedForId === c.id).map((x) => x.name),
  };
}

export interface PromoSendDue { date: ISODate; label: string; conference: Conference }

/** Unsent promo steps from today on, across upcoming events (other opportunities have no promo plan). */
export function nextSends(conferences: readonly Conference[], sent: ReadonlySet<string>, today: ISODate): PromoSendDue[] {
  const out: PromoSendDue[] = [];
  for (const c of conferences) {
    if (!isLive(c, today) || kindOf(c) === "Opportunity") continue;
    for (const [o, label] of PROMO_SCHEDULE) {
      const date = addDays(c.start, o);
      if (!sent.has(`${c.id}|${o}`) && date >= today) out.push({ date, label, conference: c });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** A consent can back a public post only if it is signed, its original is stored, it covers posting, and it is in date. */
export function consentOk(r: ConsentRecord | undefined, today: ISODate): boolean {
  return !!(r && r.signed && r.stored && !(r.scope ?? "").startsWith("Internal") && !(r.expires && r.expires < today));
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Folder name in the approved storage: year-event / reference code. */
export function consentFolder(r: ConsentRecord, conferences: readonly Conference[]): string {
  const c = conferences.find((x) => x.id === r.conferenceId);
  return `${c ? `${c.start.slice(0, 4)}-${slug(c.short)}` : "no-event"}/${r.ref}`;
}

/** Unposted posts that rely on a consent that isn't signed, stored, postable and in date. */
export function consentGaps(social: readonly SocialPost[], consents: readonly ConsentRecord[], today: ISODate): SocialPost[] {
  return social.filter((x) => x.consentRef && x.status !== "Posted" && !consentOk(consents.find((r) => r.ref === x.consentRef), today));
}
