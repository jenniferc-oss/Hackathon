// Frozen schema shapes. Field names mirror the Airtable "CC" tables; see the schema-freeze doc.
// PHI boundary: nothing here holds a patient name, contact detail, diagnosis or gait data.

export type ISODate = string; // YYYY-MM-DD

export const CONF_STATUS = ["Considering", "Planned", "Booked", "Done"] as const;
export type ConfStatus = (typeof CONF_STATUS)[number];

export const REGIONS = [
  "United States (FDA)",
  "Canada (Health Canada)",
  "European Union (EU MDR)",
  "United Kingdom (UKCA / MHRA)",
  "Mexico (COFEPRIS)",
  "Other / not set",
] as const;
export type Region = (typeof REGIONS)[number];

export const PRODUCT_LINES = ["Trexo Home", "Trexo Plus"] as const;
export type ProductLine = (typeof PRODUCT_LINES)[number];

export const DEPARTMENTS = ["Logistics", "Marketing", "Sales", "Clinical", "Admin"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export type EventKind = "Conference" | "Roadshow" | "Opportunity";

export interface Conference {
  id: string;
  appKey?: string;
  short: string;
  name: string;
  start: ISODate;
  end: ISODate;
  city: string;
  venue?: string;
  lat?: number;
  lon?: number;
  status: ConfStatus;
  booth?: string;
  audience?: string;
  website?: string;
  costRegistration?: number;
  costBooth?: number;
  costTravel?: number;
  costShipping?: number;
  costPrint?: number;
  badgeScans?: number;
  kind?: EventKind;
  region?: Region;
  /** Overrides the country inferred from the city (used for ROI by country). */
  country?: string;
  // Roadshows: the partner clinic that hosts (an organisation, never a family).
  host?: string;
  hostContact?: string; // a role at the clinic, e.g. "Clinic manager"
  attendees?: number;
  // Other opportunities. The family appears only as a reference code.
  oppType?: (typeof OPP_TYPES)[number];
  partner?: string;
  familyRef?: string;
  consentStatus?: "Not started" | "Requested" | "Signed" | "Declined";
  reach?: number;
  mediaPlan?: string;
}

export const OPP_TYPES = ["Sports event", "Community event", "Fundraiser / charity", "Awareness day", "Media / press", "Partner brand event"] as const;

export interface Task {
  id: string;
  title: string;
  conferenceId?: string;
  due?: ISODate;
  owner?: string;
  category?: Department;
  done: boolean;
}

export const LEAD_STAGES = ["New", "Contacted", "Demo done", "Proposal", "Won", "Lost"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export interface Lead {
  id: string;
  name: string; // organization or contact; families use a reference code only
  type: string;
  conferenceId?: string;
  stage: LeadStage;
  value?: number;
  /** Actual sale amount once Won. ROI uses this, falling back to value. */
  sale?: number;
  /** Date the sale closed; ROI over time counts the sale from here (else the event end). */
  closed?: ISODate;
  next?: ISODate;
  owner?: string;
}

export const EXPENSE_CATEGORIES = [
  "Registration & booth fee",
  "Flights",
  "Hotels",
  "Meals & per diem",
  "Cabs & ground transport",
  "Shipping & freight",
  "Printing & swag",
  "Booth build, furniture & AV",
  "Device & demo costs",
  "Other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_STATUS = ["Estimate", "Booked", "Paid"] as const;

/** One itemised cost line for an event. Once an event has any line, only lines count toward its cost. */
export interface Expense {
  id: string;
  conferenceId: string;
  category: ExpenseCategory;
  description?: string;
  people?: number;
  units?: number;
  unitCost?: number;
  amount: number;
  status: (typeof EXPENSE_STATUS)[number];
}

export interface Contact {
  id: string;
  name: string; // professional contacts only (distributors, clinicians, researchers); never patients or families
  role?: string;
  org?: string;
  category?: string;
  region?: string;
  conferenceId?: string;
  strength?: "New" | "Warm" | "Strong";
  next?: ISODate;
  goal?: string;
}

export interface PromoSend {
  id: string;
  conferenceId?: string;
  offset: number;
  sent: boolean;
  sentOn?: ISODate;
}

export const SOCIAL_STATUS = ["Idea", "Drafted", "Approved", "Scheduled", "Posted"] as const;
export interface SocialPost {
  id: string;
  title: string;
  conferenceId?: string;
  platform?: string;
  date?: ISODate;
  time?: string;
  owner?: string;
  status: (typeof SOCIAL_STATUS)[number];
  impressions?: number;
  engagements?: number;
  clicks?: number;
  /** Reference code of the media consent this post relies on, if it shows a person. */
  consentRef?: string;
}

// Media consent, logged by reference code only. The child's name, the signed form and the footage
// stay in the approved system; this workspace has no BAA, so nothing identifying goes here.
export const AGE_BANDS = ["Under 2", "2–5", "6–10", "11–17", "18+"] as const;
export const CONSENT_SIGNERS = ["Parent / legal guardian", "Participant (18+)", "Legal guardian of adult participant"] as const;
export const CONSENT_SCOPES = ["Photo + video, all channels", "Photo + video, social media only", "Photo only", "Internal use only (not for posting)"] as const;
export interface ConsentRecord {
  id: string;
  ref: string;
  conferenceId?: string;
  ageBand?: (typeof AGE_BANDS)[number];
  signer?: (typeof CONSENT_SIGNERS)[number];
  signed?: ISODate;
  expires?: ISODate;
  scope?: (typeof CONSENT_SCOPES)[number];
  stored: boolean; // signed original is in the approved system
  clips: number;
}

/** Order readiness for a lead. Completed steps are stored by NAME. */
export interface OrderReadiness {
  id: string;
  leadId?: string;
  path: string;
  completed: string[];
  owner?: string;
}

export const DEVICE_TYPES = ["Booth", "THEO", "TRO", "V1"] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  number?: number;
  condition?: string;
  place?: string;
  bookedForId?: string;
}

export interface Shipment {
  id: string;
  item: string;
  conferenceId?: string;
  deviceId?: string;
  direction: "Outbound" | "Return";
  qty?: number;
  carrier?: string;
  tracking?: string;
  shipBy?: ISODate;
  status: "Not started" | "Packed" | "In transit" | "Delivered" | "Returned";
}

export interface PrintOrder {
  id: string;
  item: string;
  conferenceId?: string;
  qty?: number;
  vendor?: string;
  orderBy?: ISODate;
  cost?: number;
  status: "To design" | "In design" | "Ordered" | "Delivered";
}

// Booking reference, age band and screening result only. No notes field by design.
export interface DemoBooking {
  id: string;
  ref: string;
  conferenceId?: string;
  date: ISODate;
  time: string;
  station: number;
  ageBand?: string;
  screening?: "Likely eligible" | "Clinician review" | "Pending";
  status: "Booked" | "Checked in" | "Completed" | "No-show" | "Cancelled";
  deviceId?: string;
}

export interface Clearance {
  id: string;
  region: Region;
  product: ProductLine;
  status: "To confirm" | "Cleared / approved" | "Registered" | "In progress" | "Not marketed";
  signage?: string;
  reference?: string;
  lastConfirmed?: ISODate;
}

export type ClaimStatus = "Sample (not approved)" | "RA approved" | "Withdrawn";

export interface Claim {
  id: string;
  claim: string;
  jurisdiction: Region;
  product: ProductLine;
  disclaimer?: string;
  literatureIds: string[];
  status: ClaimStatus;
}

export interface Literature {
  id: string;
  title: string;
  docNo?: string;
  rev?: string;
  url?: string;
}

export interface Settings {
  team: string[];
  stations: number;
  slotMinutes: number;
  dayStart: string; // HH:MM
  dayEnd: string;
  transitDomestic: number;
  transitInternational: number;
  homeRegion: Region;
  home: { name: string; lat: number; lon: number };
}

export const DEFAULT_SETTINGS: Settings = {
  team: ["Bayne", "Mobeen", "Srishti", "Jenn C."],
  stations: 2,
  slotMinutes: 30,
  dayStart: "09:00",
  dayEnd: "16:30",
  transitDomestic: 10,
  transitInternational: 21,
  homeRegion: "Canada (Health Canada)",
  home: { name: "Toronto area", lat: 43.65, lon: -79.38 },
};

export interface Dataset {
  conferences: Conference[];
  tasks: Task[];
  leads: Lead[];
  contacts: Contact[];
  devices: Device[];
  shipments: Shipment[];
  printOrders: PrintOrder[];
  bookings: DemoBooking[];
  clearances: Clearance[];
  claims: Claim[];
  literature: Literature[];
  promoSends: PromoSend[];
  social: SocialPost[];
  orders: OrderReadiness[];
  expenses: Expense[];
  consents: ConsentRecord[];
  settings: Settings;
  /** Airtable only: record id → when the record last changed in the base (ISO time). */
  modified?: Record<string, string>;
  /** Airtable record holding the team settings, when reading the base. */
  settingsId?: string;
}
