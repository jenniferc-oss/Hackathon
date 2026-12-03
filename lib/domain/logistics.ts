import { addDays } from "./dates";
import type { Clearance, Conference, Device, ISODate, Region, Settings, Shipment } from "./types";

const REGION_HINTS: readonly (readonly [RegExp, Region])[] = [
  [/(mexico|guadalajara)/, "Mexico (COFEPRIS)"],
  [/(canada|,\s?(ab|bc|mb|nb|nl|ns|nt|nu|on|pe|qc|sk|yt)\b|toronto|halifax|montreal|vancouver|ottawa|calgary)/, "Canada (Health Canada)"],
  [/(united kingdom|\buk\b|england|scotland|wales|london|birmingham|glasgow|manchester|liverpool)/, "United Kingdom (UKCA / MHRA)"],
  [/(ireland|greece|france|germany|spain|portugal|italy|netherlands|belgium|sweden|denmark|finland|poland|austria|czech|hungary|galway|dublin|athens|amsterdam|barcelona|madrid|lisbon|paris|berlin|vienna|copenhagen|stockholm|helsinki|prague|warsaw|milan|rome)/, "European Union (EU MDR)"],
  [/(,\s?[a-z]{2}\b|usa|united states|u\.s\.|new york|metro)/, "United States (FDA)"],
];

/** Regulatory region: the stored value if set, otherwise a guess from city/venue/name. */
export function confRegion(c: Pick<Conference, "region" | "city" | "venue" | "name">): Region {
  if (c.region) return c.region;
  const s = `${c.city ?? ""} ${c.venue ?? ""} ${c.name ?? ""}`.toLowerCase();
  for (const [re, r] of REGION_HINTS) if (re.test(s)) return r;
  return "Other / not set";
}

/** International = outside North America (by coordinates), as the prototype does. */
export function isInternational(c: Pick<Conference, "lat" | "lon">): boolean {
  if (c.lat == null || c.lon == null) return false;
  return !(c.lon > -170 && c.lon < -50 && c.lat > 14);
}

export interface KitLine {
  item: string;
  qty: number;
  direction?: "Outbound" | "Return";
  date: ISODate;
  cost?: number;
}

/** The standard booth kit: shipment lines with ship-by dates and print lines with an order-by date. */
export function boothKit(c: Conference, s: Settings): { ship: KitLine[]; print: KitLine[] } {
  const transit = (isInternational(c) ? s.transitInternational : s.transitDomestic) || 14;
  const shipBy = addDays(c.start, -transit);
  const orderBy = addDays(c.start, -45);
  return {
    ship: [
      { item: "Demo device (record serial # at packing)", qty: 1, direction: "Outbound", date: shipBy },
      { item: "Booth backdrop + table throw", qty: 1, direction: "Outbound", date: shipBy },
      { item: "Brochure & one-pager boxes", qty: 3, direction: "Outbound", date: shipBy },
      { item: "Demo consumables & sizing kit", qty: 1, direction: "Outbound", date: shipBy },
      { item: "Return shipment (device + booth)", qty: 1, direction: "Return", date: addDays(c.end, 1) },
    ],
    print: [
      { item: "Family brochure", qty: 500, date: orderBy, cost: 450 },
      { item: "Clinician one-pager", qty: 300, date: orderBy, cost: 240 },
      { item: "Distributor partnership sheet", qty: 100, date: orderBy, cost: 120 },
      { item: "Retractable banner", qty: 2, date: orderBy, cost: 380 },
      { item: "QR cards: demo booking + screener", qty: 400, date: orderBy, cost: 160 },
    ],
  };
}

export interface ChecklistItem {
  title: string;
  due: ISODate;
  warn: boolean;
  note: string;
}

/** Destination checklist. Prototype rules: confirm carnet and dangerous-goods details with the forwarder and RA. */
export function destinationChecklist(
  c: Conference,
  clearances: readonly Clearance[],
  deviceNames: readonly string[],
  s: Settings,
): ChecklistItem[] {
  const reg = confRegion(c);
  const rows = clearances.filter((x) => x.region === reg);
  const open = rows.filter((x) => x.status !== "Cleared / approved" && x.status !== "Registered");
  const transit = (isInternational(c) ? s.transitInternational : s.transitDomestic) || 14;
  const out: ChecklistItem[] = [
    {
      title: `Confirm clearance for every product line going to ${reg}`,
      due: addDays(c.start, -60),
      warn: rows.length === 0 || open.length > 0,
      note: rows.length ? `${open.length} of ${rows.length} rows are not confirmed cleared or registered` : "No clearance rows for this region yet",
    },
  ];
  if (rows.length === 0 || open.length > 0)
    out.push({
      title: "Order “not available for sale” signage for the booth",
      due: addDays(c.start, -45),
      warn: true,
      note: "EU MDR Article 21(3) requires it for non-conforming devices at trade fairs; RA confirms the rule for each country",
    });
  if (reg !== s.homeRegion) {
    out.push({ title: "ATA Carnet for temporary import and re-export", due: addDays(c.start, -30), warn: false, note: "Apply through the issuing chamber of commerce; the carnet lists every serial number" });
    out.push({ title: "Commercial or proforma invoice, HS code, country of origin", due: addDays(c.start, -21), warn: false, note: "The customs broker needs these before the device leaves" });
  }
  out.push({ title: "Lithium-battery dangerous-goods paperwork for air freight", due: addDays(c.start, -21), warn: false, note: "UN 3481 packed with equipment: confirm state of charge and packing instruction with the carrier" });
  out.push({ title: `Book freight: ${transit} days transit to ${c.city}`, due: addDays(c.start, -transit), warn: false, note: "Transit days come from settings" });
  out.push({
    title: "Record the serial numbers being shipped",
    due: addDays(c.start, -14),
    warn: deviceNames.length === 0,
    note: deviceNames.length ? deviceNames.join(", ") : "No device assigned to this conference yet",
  });
  return out.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}

/** Equipment rule: THEO only at US conferences, TRO never at US conferences, nothing until the region is known. */
export function deviceAllowed(d: Pick<Device, "type">, c: Conference): { ok: boolean; reason?: string } {
  const r = confRegion(c);
  const known = r !== "Other / not set";
  const us = r === "United States (FDA)";
  if (d.type === "THEO" && !us) return { ok: false, reason: known ? "THEO is only allowed at US conferences" : "Set this conference’s region first" };
  if (d.type === "TRO" && us) return { ok: false, reason: "TRO is not allowed at US conferences" };
  if (d.type === "TRO" && !known) return { ok: false, reason: "Set this conference’s region first" };
  return { ok: true };
}

export interface DeviceClash {
  device: string;
  a: string;
  b: string;
}

/** A device assigned (booked or shipped) to two conferences whose dates overlap. */
export function deviceClashes(devices: readonly Device[], shipments: readonly Shipment[], conferences: readonly Conference[]): DeviceClash[] {
  const byId = new Map(conferences.map((c) => [c.id, c]));
  const out: DeviceClash[] = [];
  for (const d of devices) {
    const ids = new Set<string>();
    if (d.bookedForId) ids.add(d.bookedForId);
    for (const s of shipments) if (s.deviceId === d.id && s.conferenceId) ids.add(s.conferenceId);
    const cs = [...ids].map((id) => byId.get(id)).filter((c): c is Conference => !!c).sort((a, b) => (a.start < b.start ? -1 : 1));
    for (let i = 0; i < cs.length; i++)
      for (let j = i + 1; j < cs.length; j++)
        if (cs[i].start <= cs[j].end && cs[j].start <= cs[i].end) out.push({ device: d.name, a: cs[i].short, b: cs[j].short });
  }
  return out;
}
