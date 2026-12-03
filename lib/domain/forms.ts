// Add/edit form definitions, ported from the prototype's form specs (F). PHI boundary: no notes or
// open free-text fields about people, families appear as reference codes only, and every text field
// is checked for things that look like patient details before it is saved.
import type { Coll } from "./overlay";
import {
  AGE_BANDS, CONF_STATUS, CONSENT_SCOPES, CONSENT_SIGNERS, DEPARTMENTS, DEVICE_TYPES, EXPENSE_CATEGORIES, EXPENSE_STATUS,
  LEAD_STAGES, OPP_TYPES, REGIONS, SOCIAL_STATUS,
} from "./types";
import { ORDER_PATHS } from "./templates";

export type FieldType = "text" | "number" | "date" | "time" | "url" | "select" | "conf" | "team" | "device" | "lead" | "check";
export interface Field {
  k: string;
  label: string;
  type?: FieldType; // default text
  options?: readonly string[];
  required?: boolean;
  hint?: string;
  /** Only shown when this returns true for the record being edited. */
  when?: (r: Record<string, unknown>) => boolean;
}

export const LEAD_TYPES = ["Clinic / hospital", "Clinician", "Distributor", "Researcher", "Family (ref only)", "Funder"] as const;
export const PLATFORMS = ["LinkedIn", "Instagram", "Facebook", "X", "YouTube", "TikTok"] as const;
export const CONTACT_CATEGORIES = ["Distributor", "Clinician", "Researcher", "Key opinion leader", "Funder / payer", "Media"] as const;
const isKind = (k: string) => (r: Record<string, unknown>) => (r.kind ?? "Conference") === k;

export const FORMS: Record<Exclude<Coll, "promoSends">, { title: string; fields: Field[] }> = {
  conferences: {
    title: "event",
    fields: [
      { k: "kind", label: "Type", type: "select", options: ["Conference", "Roadshow", "Opportunity"], required: true },
      { k: "short", label: "Short name", required: true },
      { k: "name", label: "Full name", required: true },
      { k: "start", label: "Start", type: "date", required: true },
      { k: "end", label: "End", type: "date", required: true },
      { k: "city", label: "City", required: true, hint: "e.g. Philadelphia, PA or Athens, Greece" },
      { k: "country", label: "Country (blank = from city)" },
      { k: "venue", label: "Venue" },
      { k: "lat", label: "Latitude", type: "number" },
      { k: "lon", label: "Longitude", type: "number" },
      { k: "status", label: "Status", type: "select", options: CONF_STATUS, required: true },
      { k: "region", label: "Regulatory region (blank = from city)", type: "select", options: REGIONS },
      { k: "booth", label: "Booth #", when: isKind("Conference") },
      { k: "audience", label: "Audience" },
      { k: "website", label: "Website (https://…)", type: "url" },
      { k: "host", label: "Host clinic", when: isKind("Roadshow") },
      { k: "hostContact", label: "Host contact (a role, e.g. Clinic manager)", when: isKind("Roadshow") },
      { k: "attendees", label: "Expected attendees", type: "number", when: isKind("Roadshow") },
      { k: "oppType", label: "Opportunity type", type: "select", options: OPP_TYPES, when: isKind("Opportunity") },
      { k: "partner", label: "Partner", when: isKind("Opportunity") },
      { k: "familyRef", label: "Family reference code (F-0000, never a name)", when: isKind("Opportunity") },
      { k: "consentStatus", label: "Guardian media consent", type: "select", options: ["Not started", "Requested", "Signed", "Declined"], when: isKind("Opportunity") },
      { k: "reach", label: "Estimated reach", type: "number", when: isKind("Opportunity") },
      { k: "mediaPlan", label: "Media plan (consented media only)", when: isKind("Opportunity") },
      { k: "costRegistration", label: "Registration cost (CAD)", type: "number" },
      { k: "costBooth", label: "Booth cost", type: "number" },
      { k: "costTravel", label: "Travel cost", type: "number" },
      { k: "costShipping", label: "Shipping cost", type: "number" },
      { k: "costPrint", label: "Print cost", type: "number" },
      { k: "badgeScans", label: "Badge scans / booth visitors", type: "number" },
    ],
  },
  tasks: {
    title: "task",
    fields: [
      { k: "title", label: "Task", required: true },
      { k: "conferenceId", label: "Event", type: "conf" },
      { k: "due", label: "Due", type: "date" },
      { k: "owner", label: "Owner", type: "team" },
      { k: "category", label: "Department", type: "select", options: DEPARTMENTS },
      { k: "done", label: "Done", type: "check" },
    ],
  },
  leads: {
    title: "lead",
    fields: [
      { k: "name", label: "Organization or contact (families: reference code only, e.g. Family ref F-0177)", required: true },
      { k: "type", label: "Type", type: "select", options: LEAD_TYPES, required: true },
      { k: "conferenceId", label: "Met at", type: "conf" },
      { k: "stage", label: "Stage", type: "select", options: LEAD_STAGES, required: true },
      { k: "value", label: "Estimated value (CAD)", type: "number" },
      { k: "sale", label: "Actual sale amount when won (CAD)", type: "number" },
      { k: "closed", label: "Date the sale closed", type: "date" },
      { k: "next", label: "Next follow-up", type: "date" },
      { k: "owner", label: "Owner", type: "team" },
    ],
  },
  contacts: {
    title: "contact",
    fields: [
      { k: "name", label: "Professional contact (name or role, never a patient or family)", required: true },
      { k: "role", label: "Role" },
      { k: "org", label: "Organization" },
      { k: "category", label: "Category", type: "select", options: CONTACT_CATEGORIES },
      { k: "region", label: "Region" },
      { k: "conferenceId", label: "Met at", type: "conf" },
      { k: "strength", label: "Relationship", type: "select", options: ["New", "Warm", "Strong"] },
      { k: "next", label: "Next touchpoint", type: "date" },
      { k: "goal", label: "Goal (business only)" },
    ],
  },
  devices: {
    title: "device or booth",
    fields: [
      { k: "name", label: "Name", required: true, hint: "e.g. THEO 4" },
      { k: "type", label: "Type", type: "select", options: DEVICE_TYPES, required: true },
      { k: "number", label: "Number", type: "number" },
      { k: "condition", label: "Condition" },
      { k: "place", label: "Stored at (city, country)" },
      { k: "bookedForId", label: "Booked for", type: "conf" },
    ],
  },
  shipments: {
    title: "shipment",
    fields: [
      { k: "item", label: "Item", required: true },
      { k: "conferenceId", label: "Event", type: "conf" },
      { k: "deviceId", label: "Device", type: "device" },
      { k: "direction", label: "Direction", type: "select", options: ["Outbound", "Return"], required: true },
      { k: "qty", label: "Qty", type: "number" },
      { k: "carrier", label: "Carrier" },
      { k: "tracking", label: "Tracking #" },
      { k: "shipBy", label: "Ship by", type: "date" },
      { k: "status", label: "Status", type: "select", options: ["Not started", "Packed", "In transit", "Delivered", "Returned"], required: true },
    ],
  },
  printOrders: {
    title: "print order",
    fields: [
      { k: "item", label: "Item", required: true },
      { k: "conferenceId", label: "Event", type: "conf" },
      { k: "qty", label: "Qty", type: "number" },
      { k: "vendor", label: "Vendor" },
      { k: "orderBy", label: "Order by", type: "date" },
      { k: "cost", label: "Cost (CAD)", type: "number" },
      { k: "status", label: "Status", type: "select", options: ["To design", "In design", "Ordered", "Delivered"], required: true },
    ],
  },
  bookings: {
    title: "demo booking",
    fields: [
      { k: "conferenceId", label: "Event", type: "conf", required: true },
      { k: "date", label: "Date", type: "date", required: true },
      { k: "time", label: "Time", type: "time", required: true },
      { k: "station", label: "Demo station", type: "number", required: true },
      { k: "ref", label: "Booking reference (D-000, never a name)", required: true },
      { k: "ageBand", label: "Age band", type: "select", options: AGE_BANDS },
      { k: "screening", label: "Screening result", type: "select", options: ["Likely eligible", "Clinician review", "Pending"] },
      { k: "status", label: "Status", type: "select", options: ["Booked", "Checked in", "Completed", "No-show", "Cancelled"], required: true },
      { k: "deviceId", label: "Device used", type: "device" },
    ],
  },
  social: {
    title: "post",
    fields: [
      { k: "title", label: "Post idea (no names or health details)", required: true },
      { k: "conferenceId", label: "Event", type: "conf" },
      { k: "platform", label: "Platform", type: "select", options: PLATFORMS },
      { k: "date", label: "Post date", type: "date" },
      { k: "time", label: "Time", type: "time" },
      { k: "owner", label: "Owner", type: "team" },
      { k: "status", label: "Status", type: "select", options: SOCIAL_STATUS, required: true },
      { k: "consentRef", label: "Consent reference for anyone shown (M-0000)" },
      { k: "impressions", label: "Impressions", type: "number" },
      { k: "engagements", label: "Engagements", type: "number" },
      { k: "clicks", label: "Link clicks", type: "number" },
    ],
  },
  consents: {
    title: "consent record",
    fields: [
      { k: "ref", label: "Reference code (M-0000, never a name)", required: true },
      { k: "conferenceId", label: "Event", type: "conf" },
      { k: "ageBand", label: "Age band", type: "select", options: AGE_BANDS },
      { k: "signer", label: "Signed by", type: "select", options: CONSENT_SIGNERS },
      { k: "signed", label: "Date signed (blank = not yet)", type: "date" },
      { k: "scope", label: "Consent covers", type: "select", options: CONSENT_SCOPES },
      { k: "expires", label: "Expires", type: "date" },
      { k: "stored", label: "Signed original stored in the approved system", type: "check" },
      { k: "clips", label: "Clips / photos taken", type: "number" },
    ],
  },
  expenses: {
    title: "cost line",
    fields: [
      { k: "conferenceId", label: "Event", type: "conf", required: true },
      { k: "category", label: "Category", type: "select", options: EXPENSE_CATEGORIES, required: true },
      { k: "description", label: "Description" },
      { k: "people", label: "People", type: "number" },
      { k: "units", label: "Units (nights, days…)", type: "number" },
      { k: "unitCost", label: "Unit cost (CAD)", type: "number" },
      { k: "amount", label: "Amount (CAD, blank = people × units × unit cost)", type: "number" },
      { k: "status", label: "Status", type: "select", options: EXPENSE_STATUS, required: true },
    ],
  },
  orders: {
    title: "order",
    fields: [
      { k: "leadId", label: "Lead", type: "lead", required: true },
      { k: "path", label: "Order path", type: "select", options: Object.keys(ORDER_PATHS), required: true },
      { k: "owner", label: "Owner", type: "team" },
    ],
  },
};

/** Things that look like patient-identifiable details. Returns a reason, or "" if the text looks fine. */
export function phiFlag(text: string): string {
  const t = text.toLowerCase();
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) return "an email address";
  if (/(\+?\d[\s().-]?){10,}/.test(text)) return "a phone number";
  if (/\b(dob|date of birth|born on|birthday)\b/.test(t)) return "a date of birth";
  if (/\b(mrn|medical record|health card|ohip|chart #|case #|case number)\b/.test(t)) return "a medical record or case number";
  if (/\b(diagnos(is|ed)|gmfcs|cerebral palsy level|seizure|medication)\b/.test(t)) return "health details";
  if (/\b(gait|walking speed|step count|steps per)\b/.test(t)) return "walking or gait data";
  return "";
}

export type Ctx = { conferenceIds?: Set<string> };

/** Field errors keyed by field, plus a general error under "". */
export function validate(coll: Exclude<Coll, "promoSends">, r: Record<string, unknown>): Record<string, string> {
  const err: Record<string, string> = {};
  for (const f of FORMS[coll].fields) {
    if (f.when && !f.when(r)) continue;
    const v = r[f.k];
    const empty = v === undefined || v === null || v === "";
    if (f.required && empty) err[f.k] = "Required";
    if (empty) continue;
    if ((f.type ?? "text") === "text" && typeof v === "string") {
      const why = phiFlag(v);
      if (why) err[f.k] = `This looks like ${why}. This app can’t hold patient information: keep it in the approved system.`;
    }
    if (f.type === "url" && typeof v === "string" && !/^https:\/\//.test(v)) err[f.k] = "Must start with https://";
    if (f.type === "number" && typeof v === "number" && Number.isNaN(v)) err[f.k] = "Not a number";
  }
  if (coll === "leads" && r.type === "Family (ref only)" && !/^Family ref F-\d{4}$|^F-\d{4}$/.test(String(r.name ?? "")))
    err.name = "Families are logged by reference code only, e.g. Family ref F-0177";
  if (coll === "conferences" && r.kind === "Opportunity" && r.familyRef && !/^F-\d{4}$/.test(String(r.familyRef)))
    err.familyRef = "Use a reference code like F-0001";
  if (coll === "consents" && r.ref && !/^M-\d{4}$/.test(String(r.ref))) err.ref = "Use a reference code like M-0142";
  if (coll === "bookings" && r.ref && !/^D-\d{3,4}$/.test(String(r.ref))) err.ref = "Use a reference code like D-108";
  if (coll === "social" && r.consentRef && !/^M-\d{4}$/.test(String(r.consentRef))) err.consentRef = "Use a reference code like M-0142";
  if (coll === "conferences" && r.start && r.end && String(r.end) < String(r.start)) err.end = "Ends before it starts";
  return err;
}
