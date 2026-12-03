// Pure mapping from app records to Airtable field values, for the tables the app can write.
// Claims, clearances and literature are RA-owned and never written. The Customers and Child
// tables are never referenced. Only fields listed in F can be sent.
import type { Coll } from "../domain/overlay";
import type { TableKey } from "./schema";

/** App collection → Airtable table, for the collections that sync. */
export const SYNCED: Partial<Record<Coll, TableKey>> = {
  conferences: "conferences",
  tasks: "tasks",
  leads: "leads",
  contacts: "network",
  devices: "devices",
  shipments: "shipments",
  printOrders: "printOrders",
  bookings: "bookings",
  social: "social",
  orders: "orders",
  promoSends: "promoSends",
  expenses: "expenses",
  consents: "consents",
};

type Kind = "text" | "num" | "date" | "link" | "bool" | "multi";
/** app field → [Airtable field key in F, kind]. Fields not listed stay in the browser. */
const FIELDS: Partial<Record<Coll, Record<string, [string, Kind]>>> = {
  conferences: {
    short: ["short", "text"], name: ["name", "text"], start: ["start", "date"], end: ["end", "date"], city: ["city", "text"], venue: ["venue", "text"],
    lat: ["lat", "num"], lon: ["lon", "num"], status: ["status", "text"], booth: ["booth", "text"], audience: ["audience", "text"], website: ["website", "text"],
    costRegistration: ["costRegistration", "num"], costBooth: ["costBooth", "num"], costTravel: ["costTravel", "num"], costShipping: ["costShipping", "num"],
    costPrint: ["costPrint", "num"], badgeScans: ["badgeScans", "num"], kind: ["kind", "text"], region: ["region", "text"], country: ["country", "text"],
    host: ["host", "text"], hostContact: ["hostContact", "text"], attendees: ["attendees", "num"], oppType: ["oppType", "text"], partner: ["partner", "text"],
    familyRef: ["familyRef", "text"], consentStatus: ["consentStatus", "text"], reach: ["reach", "num"], mediaPlan: ["mediaPlan", "text"],
  },
  tasks: { title: ["title", "text"], conferenceId: ["conference", "link"], due: ["due", "date"], owner: ["owner", "text"], category: ["category", "text"], done: ["done", "bool"] },
  leads: { name: ["name", "text"], type: ["type", "text"], conferenceId: ["conference", "link"], stage: ["stage", "text"], value: ["value", "num"], next: ["next", "date"], owner: ["owner", "text"], sale: ["sale", "num"], closed: ["closed", "date"] },
  contacts: {
    name: ["name", "text"], role: ["role", "text"], org: ["org", "text"], category: ["category", "text"], region: ["region", "text"],
    conferenceId: ["conference", "link"], strength: ["strength", "text"], next: ["next", "date"], goal: ["goal", "text"],
  },
  devices: { name: ["name", "text"], type: ["type", "text"], number: ["number", "num"], condition: ["condition", "text"], place: ["place", "text"], bookedForId: ["bookedFor", "link"] },
  shipments: {
    item: ["item", "text"], conferenceId: ["conference", "link"], deviceId: ["device", "link"], direction: ["direction", "text"], qty: ["qty", "num"],
    carrier: ["carrier", "text"], tracking: ["tracking", "text"], shipBy: ["shipBy", "date"], status: ["status", "text"],
  },
  printOrders: { item: ["item", "text"], conferenceId: ["conference", "link"], qty: ["qty", "num"], vendor: ["vendor", "text"], orderBy: ["orderBy", "date"], cost: ["cost", "num"], status: ["status", "text"] },
  bookings: {
    ref: ["ref", "text"], conferenceId: ["conference", "link"], date: ["date", "date"], time: ["time", "text"], station: ["station", "num"],
    ageBand: ["ageBand", "text"], screening: ["screening", "text"], status: ["status", "text"], deviceId: ["device", "link"],
  },
  social: {
    title: ["title", "text"], conferenceId: ["conference", "link"], platform: ["platform", "text"], date: ["date", "date"], time: ["time", "text"],
    owner: ["owner", "text"], status: ["status", "text"], impressions: ["impressions", "num"], engagements: ["engagements", "num"], clicks: ["clicks", "num"], consentRef: ["consentRef", "text"],
  },
  orders: { leadId: ["lead", "link"], path: ["path", "text"], completed: ["completed", "multi"], owner: ["owner", "text"] },
  promoSends: { conferenceId: ["conference", "link"], offset: ["offset", "num"], sent: ["sent", "bool"], sentOn: ["sentOn", "date"] },
  expenses: {
    description: ["description", "text"], conferenceId: ["conference", "link"], category: ["category", "text"], people: ["people", "num"],
    units: ["units", "num"], unitCost: ["unitCost", "num"], amount: ["amount", "num"], status: ["status", "text"],
  },
  consents: {
    ref: ["ref", "text"], conferenceId: ["conference", "link"], ageBand: ["ageBand", "text"], signer: ["signer", "text"], signed: ["signed", "date"],
    expires: ["expires", "date"], scope: ["scope", "text"], stored: ["stored", "bool"], clips: ["clips", "num"],
  },
};

export const isRecId = (v: unknown): v is string => typeof v === "string" && /^rec[A-Za-z0-9]{14}$/.test(v);

/** Whether this collection is written to Airtable. */
export const syncable = (coll: Coll): boolean => !!SYNCED[coll];

function value(kind: Kind, v: unknown): unknown {
  const empty = v === undefined || v === null || v === "";
  switch (kind) {
    case "text": return empty ? null : String(v);
    case "date": return empty ? null : String(v).slice(0, 10);
    case "num": return empty || !Number.isFinite(Number(v)) ? null : Number(v);
    case "bool": return v === true;
    case "link": return isRecId(v) ? [v] : [];
    case "multi": return Array.isArray(v) ? v.map(String) : [];
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Airtable fields (keyed by the names in F) for a record. With prev, only the fields that changed,
 * so an edit never overwrites someone else's newer change to a different field.
 */
export function toFields(coll: Coll, rec: Record<string, unknown>, prev?: Record<string, unknown>): Record<string, unknown> {
  const map = FIELDS[coll] ?? {};
  const out: Record<string, unknown> = {};
  for (const [k, [at, kind]] of Object.entries(map)) {
    const v = value(kind, rec[k]);
    if (prev && same(v, value(kind, prev[k]))) continue;
    out[at] = v;
  }
  return out;
}

/** App fields that Airtable has no column for yet (they stay in the browser). */
export function localOnlyFields(coll: Coll, rec: Record<string, unknown>): string[] {
  const map = FIELDS[coll] ?? {};
  return Object.keys(rec).filter((k) => k !== "id" && !k.startsWith("_") && !(k in map) && rec[k] !== undefined && rec[k] !== "");
}
