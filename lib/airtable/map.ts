// Pure mappers from Airtable REST records (returnFieldsByFieldId=true) to domain shapes.
import { F } from "./schema";
import type {
  Claim, Clearance, Conference, ConsentRecord, Contact, DemoBooking, Device, Expense, Lead, Literature, OrderReadiness,
  PrintOrder, PromoSend, Region, Settings, Shipment, SocialPost, Task,
} from "../domain/types";
import { DEFAULT_SETTINGS, REGIONS } from "../domain/types";

export interface AirtableRecord {
  id: string;
  fields: Record<string, unknown>;
}

const str = (v: unknown): string | undefined => {
  if (v == null || v === "") return undefined;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "object" && v && "name" in v) return String((v as { name: unknown }).name); // select via some clients
  return undefined;
};
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const links = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : (x as { id?: string })?.id)).filter((x): x is string => !!x) : [];
const link = (v: unknown): string | undefined => links(v)[0];
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter((x): x is string => !!x) : []);

function pick<K extends string>(r: AirtableRecord, map: Record<K, string>) {
  const g = (k: K) => r.fields[map[k]];
  return g;
}

export function toConference(r: AirtableRecord): Conference {
  const g = pick(r, F.conferences);
  return {
    id: r.id,
    appKey: str(g("appKey")),
    short: str(g("short")) ?? str(g("name")) ?? "Untitled",
    name: str(g("name")) ?? str(g("short")) ?? "Untitled",
    start: str(g("start")) ?? "",
    end: str(g("end")) ?? str(g("start")) ?? "",
    city: str(g("city")) ?? "",
    venue: str(g("venue")),
    lat: num(g("lat")),
    lon: num(g("lon")),
    status: (str(g("status")) as Conference["status"]) ?? "Considering",
    booth: str(g("booth")),
    audience: str(g("audience")),
    website: str(g("website")),
    costRegistration: num(g("costRegistration")),
    costBooth: num(g("costBooth")),
    costTravel: num(g("costTravel")),
    costShipping: num(g("costShipping")),
    costPrint: num(g("costPrint")),
    badgeScans: num(g("badgeScans")),
    kind: (str(g("kind")) as Conference["kind"]) ?? "Conference",
    region: str(g("region")) as Conference["region"],
    country: str(g("country")),
    host: str(g("host")),
    hostContact: str(g("hostContact")),
    attendees: num(g("attendees")),
    oppType: str(g("oppType")) as Conference["oppType"],
    partner: str(g("partner")),
    familyRef: str(g("familyRef")),
    consentStatus: str(g("consentStatus")) as Conference["consentStatus"],
    reach: num(g("reach")),
    mediaPlan: str(g("mediaPlan")),
  };
}

export function toTask(r: AirtableRecord): Task {
  const g = pick(r, F.tasks);
  return {
    id: r.id,
    title: str(g("title")) ?? "Untitled task",
    conferenceId: link(g("conference")),
    due: str(g("due")),
    owner: str(g("owner")),
    category: str(g("category")) as Task["category"],
    done: g("done") === true,
  };
}

export function toLead(r: AirtableRecord): Lead {
  const g = pick(r, F.leads);
  return {
    id: r.id,
    name: str(g("name")) ?? "—",
    type: str(g("type")) ?? "",
    conferenceId: link(g("conference")),
    stage: (str(g("stage")) as Lead["stage"]) ?? "New",
    value: num(g("value")),
    next: str(g("next")),
    owner: str(g("owner")),
    sale: num(g("sale")),
    closed: str(g("closed")),
  };
}

export function toContact(r: AirtableRecord): Contact {
  const g = pick(r, F.network);
  return {
    id: r.id,
    name: str(g("name")) ?? "—",
    role: str(g("role")),
    org: str(g("org")),
    category: str(g("category")),
    region: str(g("region")),
    conferenceId: link(g("conference")),
    strength: str(g("strength")) as Contact["strength"],
    next: str(g("next")),
    goal: str(g("goal")),
  };
}

export function toDevice(r: AirtableRecord): Device {
  const g = pick(r, F.devices);
  return {
    id: r.id,
    name: str(g("name")) ?? "—",
    type: (str(g("type")) as Device["type"]) ?? "Booth",
    number: num(g("number")),
    condition: str(g("condition")),
    place: str(g("place")),
    bookedForId: link(g("bookedFor")),
  };
}

export function toLiterature(r: AirtableRecord): Literature {
  const g = pick(r, F.literature);
  return { id: r.id, title: str(g("title")) ?? "—", docNo: str(g("docNo")), rev: str(g("rev")), url: str(g("url")) };
}

export function toClearance(r: AirtableRecord): Clearance {
  const g = pick(r, F.clearances);
  return {
    id: r.id,
    region: (str(g("region")) as Clearance["region"]) ?? "Other / not set",
    product: (str(g("product")) as Clearance["product"]) ?? "Trexo Home",
    status: (str(g("status")) as Clearance["status"]) ?? "To confirm",
    signage: str(g("signage")),
    reference: str(g("reference")),
    lastConfirmed: str(g("lastConfirmed")),
  };
}

export function toPrintOrder(r: AirtableRecord): PrintOrder {
  const g = pick(r, F.printOrders);
  return {
    id: r.id,
    item: str(g("item")) ?? "—",
    conferenceId: link(g("conference")),
    qty: num(g("qty")),
    vendor: str(g("vendor")),
    orderBy: str(g("orderBy")),
    cost: num(g("cost")),
    status: (str(g("status")) as PrintOrder["status"]) ?? "To design",
  };
}

export function toPromoSend(r: AirtableRecord): PromoSend {
  const g = pick(r, F.promoSends);
  return { id: r.id, conferenceId: link(g("conference")), offset: num(g("offset")) ?? 0, sent: g("sent") === true, sentOn: str(g("sentOn")) };
}

export function toSocialPost(r: AirtableRecord): SocialPost {
  const g = pick(r, F.social);
  return {
    id: r.id,
    title: str(g("title")) ?? "—",
    conferenceId: link(g("conference")),
    platform: str(g("platform")),
    date: str(g("date")),
    time: str(g("time")),
    owner: str(g("owner")),
    status: (str(g("status")) as SocialPost["status"]) ?? "Idea",
    impressions: num(g("impressions")),
    engagements: num(g("engagements")),
    clicks: num(g("clicks")),
    consentRef: str(g("consentRef")),
  };
}

export function toShipment(r: AirtableRecord): Shipment {
  const g = pick(r, F.shipments);
  return {
    id: r.id,
    item: str(g("item")) ?? "—",
    conferenceId: link(g("conference")),
    deviceId: link(g("device")),
    direction: (str(g("direction")) as Shipment["direction"]) ?? "Outbound",
    qty: num(g("qty")),
    carrier: str(g("carrier")),
    tracking: str(g("tracking")),
    shipBy: str(g("shipBy")),
    status: (str(g("status")) as Shipment["status"]) ?? "Not started",
  };
}

export function toBooking(r: AirtableRecord): DemoBooking {
  const g = pick(r, F.bookings);
  return {
    id: r.id,
    ref: str(g("ref")) ?? "—",
    conferenceId: link(g("conference")),
    date: str(g("date")) ?? "",
    time: str(g("time")) ?? "",
    station: num(g("station")) ?? 1,
    ageBand: str(g("ageBand")),
    screening: str(g("screening")) as DemoBooking["screening"],
    status: (str(g("status")) as DemoBooking["status"]) ?? "Booked",
    deviceId: link(g("device")),
  };
}

export function toClaim(r: AirtableRecord): Claim {
  const g = pick(r, F.claims);
  return {
    id: r.id,
    claim: str(g("claim")) ?? "",
    jurisdiction: (str(g("jurisdiction")) as Claim["jurisdiction"]) ?? "Other / not set",
    product: (str(g("product")) as Claim["product"]) ?? "Trexo Home",
    disclaimer: str(g("disclaimer")),
    literatureIds: links(g("literature")),
    status: (str(g("status")) as Claim["status"]) ?? "Sample (not approved)",
  };
}

export function toOrder(r: AirtableRecord): OrderReadiness {
  const g = pick(r, F.orders);
  return { id: r.id, leadId: link(g("lead")), path: str(g("path")) ?? "", completed: strs(g("completed")), owner: str(g("owner")) };
}

export function toExpense(r: AirtableRecord): Expense {
  const g = pick(r, F.expenses);
  return {
    id: r.id,
    conferenceId: link(g("conference")) ?? "",
    category: (str(g("category")) as Expense["category"]) ?? "Other",
    description: str(g("description")),
    people: num(g("people")),
    units: num(g("units")),
    unitCost: num(g("unitCost")),
    amount: num(g("amount")) ?? 0,
    status: (str(g("status")) as Expense["status"]) ?? "Estimate",
  };
}

export function toConsent(r: AirtableRecord): ConsentRecord {
  const g = pick(r, F.consents);
  return {
    id: r.id,
    ref: str(g("ref")) ?? "—",
    conferenceId: link(g("conference")),
    ageBand: str(g("ageBand")) as ConsentRecord["ageBand"],
    signer: str(g("signer")) as ConsentRecord["signer"],
    signed: str(g("signed")),
    expires: str(g("expires")),
    scope: str(g("scope")) as ConsentRecord["scope"],
    stored: g("stored") === true,
    clips: num(g("clips")) ?? 0,
  };
}

/** The team settings row; anything blank or invalid falls back to the defaults. */
export function toSettings(r: AirtableRecord | undefined): Settings {
  if (!r) return DEFAULT_SETTINGS;
  const g = pick(r, F.settings);
  const d = DEFAULT_SETTINGS;
  const hhmm = (v: unknown, dflt: string) => { const t = str(v); return t && /^\d{2}:\d{2}$/.test(t) ? t : dflt; };
  const team = (str(g("team")) ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const region = str(g("homeRegion"));
  return {
    team: team.length ? team : d.team,
    stations: num(g("stations")) ?? d.stations,
    slotMinutes: num(g("slotMinutes")) ?? d.slotMinutes,
    dayStart: hhmm(g("dayStart"), d.dayStart),
    dayEnd: hhmm(g("dayEnd"), d.dayEnd),
    transitDomestic: num(g("transitDomestic")) ?? d.transitDomestic,
    transitInternational: num(g("transitInternational")) ?? d.transitInternational,
    homeRegion: region && (REGIONS as readonly string[]).includes(region) ? (region as Region) : d.homeRegion,
    home: { name: str(g("homeName")) ?? d.home.name, lat: num(g("homeLat")) ?? d.home.lat, lon: num(g("homeLon")) ?? d.home.lon },
  };
}

/** App settings → Airtable fields (by key in F.settings). */
export function settingsFields(s: Settings): Record<string, unknown> {
  return {
    team: s.team.join(", "),
    stations: s.stations,
    slotMinutes: s.slotMinutes,
    dayStart: s.dayStart,
    dayEnd: s.dayEnd,
    transitDomestic: s.transitDomestic,
    transitInternational: s.transitInternational,
    homeRegion: s.homeRegion,
    homeName: s.home.name,
    homeLat: s.home.lat,
    homeLon: s.home.lon,
  };
}
