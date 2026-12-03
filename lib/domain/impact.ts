import type { Conference, Contact, DemoBooking, Lead } from "./types";

export interface Impact {
  conferenceId: string;
  cost: number;
  leads: number;
  won: number;
  pipeline: number;
  demos: number;
  contacts: number;
  costPerLead: number | null;
  /** (won + 25% of open pipeline) ÷ cost */
  weightedReturn: number | null;
}

export function conferenceCost(c: Conference): number {
  return [c.costRegistration, c.costBooth, c.costTravel, c.costShipping, c.costPrint].reduce<number>((s, v) => s + (v ?? 0), 0);
}

export function impact(c: Conference, leads: readonly Lead[], bookings: readonly DemoBooking[], contacts: readonly Contact[]): Impact {
  const cost = conferenceCost(c);
  const ls = leads.filter((l) => l.conferenceId === c.id);
  const won = ls.filter((l) => l.stage === "Won").reduce((s, l) => s + (l.value ?? 0), 0);
  const pipeline = ls.filter((l) => l.stage !== "Won" && l.stage !== "Lost").reduce((s, l) => s + (l.value ?? 0), 0);
  const demos = bookings.filter((b) => b.conferenceId === c.id && b.status !== "Cancelled" && b.status !== "No-show").length;
  return {
    conferenceId: c.id,
    cost,
    leads: ls.length,
    won,
    pipeline,
    demos,
    contacts: contacts.filter((n) => n.conferenceId === c.id).length,
    costPerLead: ls.length ? cost / ls.length : null,
    weightedReturn: cost ? (won + pipeline * 0.25) / cost : null,
  };
}
