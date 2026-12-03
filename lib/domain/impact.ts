// Impact and ROI. Success is measured by sales won, not booth traffic.
import { addDays } from "./dates";
import { costOf, countryOf } from "./costs";
import type { Conference, Contact, DemoBooking, Expense, ISODate, Lead } from "./types";

/** Revenue from a won lead: the actual sale amount, else its estimated value. */
export const saleOf = (l: Pick<Lead, "sale" | "value">) => l.sale || l.value || 0;

export interface Impact {
  conferenceId: string;
  cost: number;
  scans: number;
  leads: number;
  salesWon: number;
  /** Revenue from won leads. */
  won: number;
  pipeline: number;
  demos: number;
  contacts: number;
  /** Lead → sale conversion. */
  conversion: number | null;
  /** Revenue won ÷ cost. 1.0 = broke even. Open pipeline is NOT counted. */
  roi: number | null;
  costPerSale: number | null;
  costPerLead: number | null;
  /** The prototype's older measure, kept for comparison: (won + 25% of open pipeline) ÷ cost. */
  weightedReturn: number | null;
}

export interface ImpactInputs {
  leads: readonly Lead[];
  bookings: readonly DemoBooking[];
  contacts: readonly Contact[];
  expenses: readonly Expense[];
}

export function impact(c: Conference, d: ImpactInputs): Impact {
  const cost = costOf(c, d.expenses);
  const ls = d.leads.filter((l) => l.conferenceId === c.id);
  const wonLeads = ls.filter((l) => l.stage === "Won");
  const won = wonLeads.reduce((s, l) => s + saleOf(l), 0);
  const pipeline = ls.filter((l) => l.stage !== "Won" && l.stage !== "Lost").reduce((s, l) => s + (l.value ?? 0), 0);
  return {
    conferenceId: c.id,
    cost,
    scans: c.badgeScans ?? 0,
    leads: ls.length,
    salesWon: wonLeads.length,
    won,
    pipeline,
    demos: d.bookings.filter((b) => b.conferenceId === c.id && b.status !== "Cancelled" && b.status !== "No-show").length,
    contacts: d.contacts.filter((n) => n.conferenceId === c.id).length,
    conversion: ls.length ? wonLeads.length / ls.length : null,
    roi: cost ? won / cost : null,
    costPerSale: wonLeads.length ? cost / wonLeads.length : null,
    costPerLead: ls.length ? cost / ls.length : null,
    weightedReturn: cost ? (won + pipeline * 0.25) / cost : null,
  };
}

export interface CountryImpact {
  country: string;
  events: number;
  cost: number;
  scans: number;
  demos: number;
  leads: number;
  salesWon: number;
  won: number;
  pipeline: number;
  conversion: number | null;
  /** Visitor (badge scan) → sale. */
  visitorConversion: number | null;
  roi: number | null;
  costPerSale: number | null;
}

/** Events grouped by country, best ROI first. Countries with no cost and no leads are dropped. */
export function impactByCountry(events: readonly Conference[], d: ImpactInputs): CountryImpact[] {
  const g = new Map<string, Omit<CountryImpact, "conversion" | "visitorConversion" | "roi" | "costPerSale">>();
  for (const c of events) {
    const k = countryOf(c);
    const r = impact(c, d);
    const o = g.get(k) ?? { country: k, events: 0, cost: 0, scans: 0, demos: 0, leads: 0, salesWon: 0, won: 0, pipeline: 0 };
    o.events++;
    o.cost += r.cost;
    o.scans += r.scans;
    o.demos += r.demos;
    o.leads += r.leads;
    o.salesWon += r.salesWon;
    o.won += r.won;
    o.pipeline += r.pipeline;
    g.set(k, o);
  }
  return [...g.values()]
    .filter((o) => o.cost || o.leads)
    .map((o) => ({
      ...o,
      conversion: o.leads ? o.salesWon / o.leads : null,
      visitorConversion: o.scans ? o.salesWon / o.scans : null,
      roi: o.cost ? o.won / o.cost : null,
      costPerSale: o.salesWon ? o.cost / o.salesWon : null,
    }))
    .sort((a, b) => (b.roi ?? -1) - (a.roi ?? -1));
}

/** Month-ends from the first event to the last event end (or today), for the ROI-over-time slider. */
export function roiMonths(events: readonly Conference[], today: ISODate): ISODate[] {
  const starts = events.map((c) => c.start).filter(Boolean).sort();
  if (!starts.length) return [today];
  const end = [today, ...events.map((c) => c.end || c.start)].sort().pop()!;
  const out: ISODate[] = [];
  let [y, m] = starts[0].split("-").map(Number);
  for (;;) {
    const firstOfNext = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`;
    const monthEnd = addDays(firstOfNext, -1);
    out.push(monthEnd);
    if (monthEnd >= end || out.length >= 120) break;
    [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1];
  }
  return out;
}

export interface CountryAsOf {
  country: string;
  cost: number;
  won: number;
  salesWon: number;
  roi: number | null;
  /** Mean position of the country's events, for the map. Absent when no event has coordinates. */
  lat?: number;
  lon?: number;
}

/** ROI by country as of a date: costs of events that had started, sales that had closed. */
export function roiAsOf(events: readonly Conference[], d: ImpactInputs, asOf: ISODate): CountryAsOf[] {
  const g = new Map<string, CountryAsOf & { la: number; lo: number; n: number }>();
  for (const c of events) {
    if (!c.start || c.start > asOf) continue;
    const k = countryOf(c);
    const o = g.get(k) ?? { country: k, cost: 0, won: 0, salesWon: 0, roi: null, la: 0, lo: 0, n: 0 };
    o.cost += costOf(c, d.expenses);
    if (c.lat != null && c.lon != null && (c.lat || c.lon)) {
      o.la += c.lat;
      o.lo += c.lon;
      o.n++;
    }
    for (const l of d.leads)
      if (l.conferenceId === c.id && l.stage === "Won" && (l.closed || c.end || c.start) <= asOf) {
        o.won += saleOf(l);
        o.salesWon++;
      }
    g.set(k, o);
  }
  return [...g.values()]
    .filter((o) => o.cost || o.won)
    .map(({ la, lo, n, ...o }) => ({ ...o, roi: o.cost ? o.won / o.cost : null, ...(n ? { lat: la / n, lon: lo / n } : {}) }));
}
