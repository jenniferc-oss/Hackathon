import { addDays } from "./dates";
import { LEAD_TYPES, phiFlag } from "./forms";
import type { Conference, Contact, ISODate, Lead } from "./types";

/** Lead types a business card can map to. Families never come from a card. */
export const CARD_LEAD_TYPES = LEAD_TYPES.filter((t) => !t.startsWith("Family"));

export interface CardFields {
  name: string;
  title: string;
  organization: string;
  email: string;
  phone: string;
  website: string;
  location: string;
  type: string;
}

export const CARD_PROMPT = `Read the business card in the image. Return ONLY a JSON object with keys name, title, organization, email, phone, website, location, type. type must be one of: ${CARD_LEAD_TYPES.join(", ")} (best guess from title and organization). Use "" for anything not on the card. If the image is not a business card, or it shows patient or health information, return {"error":"short reason"} instead.`;

const KEYS: (keyof CardFields)[] = ["name", "title", "organization", "email", "phone", "website", "location", "type"];

/** Pull the JSON object out of the model's reply. */
export function parseCardReply(text: string): { fields: CardFields } | { error: string } {
  const m = String(text ?? "").match(/\{[\s\S]*\}/);
  if (!m) return { error: "Could not read the card" };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return { error: "Could not read the card" };
  }
  if (typeof raw.error === "string" && raw.error) return { error: raw.error };
  const fields = Object.fromEntries(KEYS.map((k) => [k, typeof raw[k] === "string" ? (raw[k] as string).trim() : ""])) as unknown as CardFields;
  if (!(CARD_LEAD_TYPES as readonly string[]).includes(fields.type)) fields.type = "Clinician";
  return { fields };
}

export const EMPTY_CARD: CardFields = { name: "", title: "", organization: "", email: "", phone: "", website: "", location: "", type: "Clinician" };

const CATEGORY: Record<string, string> = { "Clinic / hospital": "Clinician", Clinician: "Clinician", Distributor: "Distributor", Researcher: "Researcher", Funder: "Funder / payer" };

/**
 * The lead and networking contact a scanned card becomes. Email, phone and website are shown in the
 * dialog for copying into the CRM but are not saved here: this app holds no contact details.
 */
export function cardToRecords(f: CardFields, conf: Conference | undefined, owner: string, today: ISODate): { lead: Omit<Lead, "id">; contact: Omit<Contact, "id"> } {
  const next = conf && conf.end >= today ? addDays(conf.end, 2) : addDays(today, 2);
  const lead: Omit<Lead, "id"> = { name: f.organization ? `${f.name} — ${f.organization}` : f.name, type: f.type, stage: "New", next };
  const contact: Omit<Contact, "id"> = { name: f.name, strength: "New", next, category: CATEGORY[f.type] ?? "Clinician" };
  if (conf) lead.conferenceId = contact.conferenceId = conf.id;
  if (owner) lead.owner = owner;
  if (f.title) contact.role = f.title;
  if (f.organization) contact.org = f.organization;
  if (f.location) contact.region = f.location;
  return { lead, contact };
}

/** Field errors for the parts of a card that get saved. */
export function cardErrors(f: CardFields): Partial<Record<keyof CardFields, string>> {
  const err: Partial<Record<keyof CardFields, string>> = {};
  if (!f.name.trim()) err.name = "Required";
  for (const k of ["name", "title", "organization", "location"] as const) {
    const why = phiFlag(f[k]);
    if (why) err[k] = `This looks like ${why}. Keep it in the CRM, not here.`;
  }
  return err;
}
