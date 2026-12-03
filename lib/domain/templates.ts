// Ported from the Conference Command Center prototype. Offsets are days relative to the
// event: negative counts back from the start date, positive counts on from the end date.
// These are a starting template, not an agreed SOP.
import type { Department } from "./types";

export type TaskTemplate = readonly (readonly [number, string, Department])[];

export const CONFERENCE_TASKS: TaskTemplate = [
  [-120, "Confirm exhibitor registration & booth", "Admin"],
  [-90, "Book travel and hotel", "Logistics"],
  [-60, "Reserve demo device(s) and record serial numbers", "Clinical"],
  [-45, "Approve print artwork and order", "Marketing"],
  [-30, "Open demo booking + publish screener", "Clinical"],
  [-21, "Ship booth kit", "Logistics"],
  [-14, "Confirm on-site clinician for demos", "Clinical"],
  [-7, "Set up lead capture (badge scanner / form)", "Sales"],
  [-1, "Booth set-up and device check", "Logistics"],
  [1, "Pack and ship return kit", "Logistics"],
  [3, "Upload leads to CRM and assign owners", "Sales"],
  [14, "Write impact report", "Admin"],
];

export const ROADSHOW_TASKS: TaskTemplate = [
  [-60, "Confirm date and space with the host clinic", "Sales"],
  [-45, "Agree host terms with the clinic", "Admin"],
  [-42, "Reserve demo device(s) and record serial numbers", "Clinical"],
  [-35, "Co-branded invite approved by the clinic and marketing", "Marketing"],
  [-30, "Host clinic sends invites to its families and therapists", "Marketing"],
  [-30, "Book travel and hotel", "Logistics"],
  [-21, "Open demo slots + share the screener link with the clinic", "Clinical"],
  [-14, "Ship device and roadshow kit", "Logistics"],
  [-7, "Confirm Trexo-trained clinician on site", "Clinical"],
  [-1, "Set up the space and check the device", "Logistics"],
  [1, "Ship the device back", "Logistics"],
  [2, "Thank-you to the host clinic", "Sales"],
  [3, "Upload leads to CRM and assign owners", "Sales"],
  [10, "Roadshow recap and host feedback", "Admin"],
];

export const OPPORTUNITY_TASKS: TaskTemplate = [
  [-45, "Confirm the opportunity with the partner / organizer", "Marketing"],
  [-40, "Venue approval for the device on site (access route, space, liability)", "Admin"],
  [-35, "Invite a participating family through their clinic", "Marketing"],
  [-30, "Guardian media consent signed through the approved process", "Marketing"],
  [-21, "Reserve the device and Trexo-trained staff", "Clinical"],
  [-21, "Media plan: photographer, posts, press", "Marketing"],
  [-14, "Regulatory review of all copy: no therapeutic claims", "Marketing"],
  [-7, "Ship or transport the device", "Logistics"],
  [-2, "Wardrobe check: long pants, no shorts in the Trexo", "Marketing"],
  [0, "On site: device check and supervision", "Clinical"],
  [1, "Post content (consented media only)", "Marketing"],
  [3, "Thank-you to the family and the partner", "Marketing"],
  [7, "Log reach and results", "Marketing"],
];

/** Promo send schedule, counted back from the start date. */
export const PROMO_SCHEDULE: readonly (readonly [number, string])[] = [
  [-90, "Save-the-date email to regional clinicians & distributors"],
  [-60, "Social campaign starts: booth number + demo-booking link"],
  [-45, "Print order deadline (brochures, banners, one-pagers)"],
  [-30, "Demo invitation email with eligibility screener link"],
  [-14, "Reminder email + clinician-partner co-promotion"],
  [-3, "Final reminder: booth map and demo times"],
  [0, "Live posts from the booth"],
  [3, "Thank-you email + visitor survey"],
  [14, "Nurture follow-up: case study or webinar invite"],
];

/** Order-readiness steps per buyer path. Progress is stored by step name, never by position. */
export const ORDER_PATHS: Record<string, readonly string[]> = {
  "Family via clinic": [
    "Suitability assessment by a Trexo-trained clinician",
    "Prescription or letter of medical necessity",
    "Funding source confirmed",
    "Quote issued",
    "Sizing / fitting appointment booked",
    "Caregiver training scheduled",
    "Service & warranty plan agreed",
  ],
  "Clinic / hospital": [
    "Decision-maker and budget holder identified",
    "Clinical evaluation or trial period",
    "Vendor registration / procurement forms",
    "Quote and purchase order",
    "Staff training & certification",
    "Service contract signed",
    "Delivery and installation date",
  ],
  Distributor: [
    "NDA signed",
    "Territory & reimbursement assessment",
    "Regulatory registration in territory",
    "Distribution agreement signed",
    "Sales & service training completed",
    "Demo unit ordered",
    "First customer pipeline agreed",
  ],
  Research: [
    "Study protocol shared",
    "Ethics / IRB approval status confirmed",
    "Research agreement and pricing",
    "Data-sharing terms agreed",
    "Device loan or purchase order",
  ],
};
