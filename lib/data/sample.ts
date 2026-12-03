// Synthetic seed data, ported from the prototype's sample(). The same rows were loaded into the
// Airtable sandbox base. None of it is real: costs, scans, lead values and contacts are made up.
// Families appear as reference codes only (PHI boundary).
import { boothKit } from "../domain/logistics";
import { taskTemplateFor } from "../domain/schedule";
import { PROMO_SCHEDULE } from "../domain/templates";
import { addDays } from "../domain/dates";
import { DEFAULT_SETTINGS, type ConsentRecord, type Conference, type Dataset, type DemoBooking, type Expense, type SocialPost } from "../domain/types";

const C = (c: Conference | Omit<Conference, "kind">): Conference => ({ kind: "Conference", ...c });

export const SAMPLE_CONFERENCES: Conference[] = [
  C({ id: "ab-la", short: "Abilities LA", name: "Abilities International Accessibility Conference — Los Angeles", start: "2027-01-13", end: "2027-01-14", city: "Los Angeles, CA", venue: "Venue TBC", lat: 34.04, lon: -118.27, status: "Considering", audience: "Assistive-tech professionals, clinicians, families" }),
  C({ id: "csm27", short: "APTA CSM", name: "APTA Combined Sections Meeting 2027", start: "2027-02-04", end: "2027-02-06", city: "Philadelphia, PA", venue: "Pennsylvania Convention Center", lat: 39.955, lon: -75.159, status: "Booked", booth: "1427", audience: "Physical therapists incl. APTA Pediatrics", website: "https://csm.apta.org/registration", costRegistration: 2900, costBooth: 14000, costTravel: 9800, costShipping: 3200, costPrint: 2100 }),
  C({ id: "resna27", short: "RESNA", name: "RESNA 2027 at Abilities International — NY Metro", start: "2027-04-29", end: "2027-04-30", city: "New York metro area", venue: "Venue TBC", lat: 40.73, lon: -74.17, status: "Planned", audience: "Rehab engineers, ATPs, seating & mobility" }),
  C({ id: "wpc27", short: "World Physio", name: "World Physiotherapy Congress 2027", start: "2027-05-14", end: "2027-05-16", city: "Guadalajara, Mexico", venue: "Venue TBC", lat: 20.67, lon: -103.35, status: "Considering", audience: "Physiotherapists worldwide, distributors", website: "https://world.physio/congress" }),
  C({ id: "eacd27", short: "EACD", name: "EACD Annual Meeting 2027", start: "2027-06-09", end: "2027-06-12", city: "Athens, Greece", venue: "Venue TBC", lat: 37.98, lon: 23.73, status: "Planned", audience: "European childhood-disability clinicians & researchers" }),
  C({ id: "aacpdm27", short: "AACPDM", name: "AACPDM 81st Annual Meeting", start: "2027-09-22", end: "2027-09-25", city: "Denver, CO", venue: "Sheraton Denver Downtown", lat: 39.744, lon: -104.99, status: "Booked", audience: "Cerebral palsy & developmental medicine clinicians, researchers", costRegistration: 2400, costBooth: 9000, costTravel: 10500, costShipping: 3600, costPrint: 1800 }),
  C({ id: "aap27", short: "AAP NCE", name: "AAP National Conference & Exhibition 2027", start: "2027-10-15", end: "2027-10-19", city: "Chicago, IL", venue: "McCormick Place", lat: 41.851, lon: -87.616, status: "Considering", audience: "Pediatricians" }),
  C({ id: "cpa26", short: "CPA 2026", name: "CPA Congress 2026", start: "2026-05-28", end: "2026-05-30", city: "Halifax, NS", lat: 44.65, lon: -63.57, status: "Done", audience: "Canadian physiotherapists", costRegistration: 1800, costBooth: 6500, costTravel: 7200, costShipping: 2400, costPrint: 1500, badgeScans: 210 }),
  C({ id: "eacd26", short: "EACD 2026", name: "EACD Annual Meeting 2026", start: "2026-06-03", end: "2026-06-06", city: "Galway, Ireland", venue: "University of Galway", lat: 53.27, lon: -9.06, status: "Done", audience: "European clinicians & researchers", costRegistration: 2600, costBooth: 9800, costTravel: 14500, costShipping: 6800, costPrint: 1900, badgeScans: 265 }),
  C({ id: "aap26", short: "AAP 2026", name: "AAP National Conference & Exhibition 2026", start: "2026-10-02", end: "2026-10-06", city: "San Diego, CA", venue: "San Diego Convention Center", lat: 32.706, lon: -117.162, status: "Done", audience: "Pediatricians", costRegistration: 3200, costBooth: 18500, costTravel: 12800, costShipping: 4100, costPrint: 2600, badgeScans: 540 }),
  // Roadshows and other opportunities (synthetic, clearly labelled). Families appear as reference codes only.
  { id: "rs-clinic27", kind: "Roadshow", short: "SAMPLE roadshow", name: "SAMPLE — Demo day at a partner pediatric clinic", start: "2027-02-17", end: "2027-02-17", city: "Mississauga, ON", venue: "Clinic gym", lat: 43.59, lon: -79.64, status: "Planned", host: "SAMPLE — partner pediatric clinic", hostContact: "Clinic manager", attendees: 25, audience: "Families and therapists from the clinic" },
  { id: "rs-ottawa26", kind: "Roadshow", short: "SAMPLE roadshow 2026", name: "SAMPLE — Demo day at a partner rehab centre", start: "2026-09-12", end: "2026-09-12", city: "Ottawa, ON", venue: "Therapy gym", lat: 45.42, lon: -75.69, status: "Done", host: "SAMPLE — partner rehab centre", hostContact: "Therapy lead", attendees: 18, audience: "Families and therapists" },
  { id: "op-ballgame27", kind: "Opportunity", oppType: "Sports event", short: "SAMPLE ball game", name: "SAMPLE — Accessibility night at a pro baseball game", start: "2027-04-02", end: "2027-04-02", city: "Toronto, ON", venue: "Stadium", lat: 43.64, lon: -79.39, status: "Considering", partner: "SAMPLE — team community office", familyRef: "F-0000", consentStatus: "Not started", reach: 30000, mediaPlan: "Photographer + Instagram reel (consented media only)" },
  { id: "op-walk27", kind: "Opportunity", oppType: "Community event", short: "SAMPLE community walk", name: "SAMPLE — Community accessibility walk", start: "2027-05-29", end: "2027-05-29", city: "Toronto, ON", venue: "Waterfront park", lat: 43.63, lon: -79.42, status: "Planned", partner: "SAMPLE — local CP association", familyRef: "F-0001", consentStatus: "Requested", reach: 2500, mediaPlan: "Short video for LinkedIn and Instagram" },
];

const conf = (id: string) => SAMPLE_CONFERENCES.find((c) => c.id === id)!;

// Itemised costs for APTA CSM only, so the Costs view has something to show. They add up to the
// same $32,000 entered on the event record, split into the prototype's categories. Made-up figures.
const E = (n: number, category: Expense["category"], description: string, amount: number, status: Expense["status"], people?: number, units?: number, unitCost?: number): Expense =>
  ({ id: `exp-csm27-${n}`, conferenceId: "csm27", category, description, amount, status, people, units, unitCost });
export const SAMPLE_EXPENSES: Expense[] = [
  E(1, "Registration & booth fee", "Exhibitor registration", 2900, "Paid"),
  E(2, "Registration & booth fee", "10×10 booth space", 9500, "Paid"),
  E(3, "Booth build, furniture & AV", "Furniture, carpet, power and lead retrieval", 4500, "Booked"),
  E(4, "Flights", "Return flights YYZ–PHL × 4", 3200, "Booked", 4, 1, 800),
  E(5, "Hotels", "4 room(s) × 4 nights", 4480, "Booked", 4, 4, 280),
  E(6, "Meals & per diem", "Meals for 4 × 4 days", 1520, "Estimate", 4, 4, 95),
  E(7, "Cabs & ground transport", "Cabs and airport transfers", 600, "Estimate"),
  E(8, "Shipping & freight", "Booth kit and demo device, both ways", 3200, "Estimate"),
  E(9, "Printing & swag", "Brochures, one-pagers, banner, QR cards", 2100, "Estimate"),
];

function buildSample(): Dataset {
  const team = DEFAULT_SETTINGS.team;
  const tasks = ["csm27", "aacpdm27", "resna27"].flatMap((cid) =>
    taskTemplateFor(conf(cid)).map((t, i) => ({ id: `${cid}-t${i}`, title: t.title, conferenceId: cid, due: t.due, category: t.category, owner: "", done: false })),
  );
  tasks.forEach((t, i) => {
    t.owner = team[i % 4];
    t.done = !!t.due && t.due < "2026-11-25";
  });

  const kit = boothKit(conf("csm27"), DEFAULT_SETTINGS);
  const shipments = kit.ship.map((k, i) => ({
    id: `csm27-s${i}`, item: k.item, conferenceId: "csm27", direction: k.direction!, qty: k.qty, shipBy: k.date,
    status: (i === 0 ? "Packed" : "Not started") as "Packed" | "Not started", deviceId: i === 0 || i === 4 ? "tpx1" : undefined,
  }));
  const printOrders = kit.print.map((k, i) => ({
    id: `csm27-p${i}`, item: k.item, conferenceId: "csm27", qty: k.qty, vendor: "VistaPrint", orderBy: k.date, cost: k.cost,
    status: (i === 0 ? "Ordered" : i === 1 ? "In design" : "To design") as "Ordered" | "In design" | "To design",
  }));

  const bookings: DemoBooking[] = (
    [
      ["2027-02-04", "10:00", "6–10", "Likely eligible"],
      ["2027-02-04", "10:30", "2–5", "Clinician review"],
      ["2027-02-04", "13:00", "6–10", "Likely eligible"],
      ["2027-02-05", "09:30", "11–17", "Likely eligible"],
      ["2027-02-05", "11:00", "2–5", "Pending"],
      ["2027-02-05", "14:00", "6–10", "Likely eligible"],
    ] as const
  ).map(([date, time, ageBand, screening], i) => ({ id: `D-${101 + i}`, ref: `D-${101 + i}`, conferenceId: "csm27", date, time, station: 1, ageBand, screening, status: "Booked", deviceId: "tpx1" }));
  bookings.push({ id: "D-107", ref: "D-107", conferenceId: "csm27", date: "2027-02-04", time: "10:00", station: 2, ageBand: "6–10", screening: "Likely eligible", status: "Booked" });

  const social: SocialPost[] = (
    [
      [-60, "LinkedIn", "Announcement: we are exhibiting at APTA CSM (booth 1427)"],
      [-45, "Instagram", "Behind the scenes: getting the demo device ready"],
      [-30, "LinkedIn", "Clinicians: book a demo slot at APTA CSM"],
      [-21, "Facebook", "Families: book a free device demo at APTA CSM"],
      [-14, "LinkedIn", "Speaker or clinical-team spotlight"],
      [-7, "Instagram", "Countdown: one week to APTA CSM"],
      [-1, "X", "Booth set-up day (booth 1427)"],
      [0, "LinkedIn", "Live from the booth: come say hello"],
    ] as const
  ).map(([o, platform, title], i) => {
    const date = addDays("2027-02-04", o);
    return { id: `soc-csm27-${i}`, title, conferenceId: "csm27", platform, date, time: o === 0 ? "10:00" : "12:00", owner: "Mobeen", status: date < "2027-01-01" ? "Drafted" : "Idea" };
  });
  social.push(
    { id: "soc-aap26-0", title: "Live from the booth: come say hello", conferenceId: "aap26", platform: "LinkedIn", date: "2026-10-02", owner: "Mobeen", status: "Posted", impressions: 4120, engagements: 205, clicks: 82 },
    { id: "soc-aap26-1", title: "Thank you AAP 2026: recap and what is next", conferenceId: "aap26", platform: "LinkedIn", date: "2026-10-08", owner: "Mobeen", status: "Posted", impressions: 3060, engagements: 184, clicks: 74 },
  );

  social[social.findIndex((x) => x.id === "soc-aap26-0")].consentRef = "M-0101";
  social.push({ id: "soc-ballgame-0", title: "Reel: accessibility night at the ball park", conferenceId: "op-ballgame27", platform: "Instagram", date: "2027-04-03", owner: "Mobeen", status: "Drafted", consentRef: "M-0103" });

  // Media consent by reference code only: no names, forms or footage (those stay in the approved system).
  const consents: ConsentRecord[] = [
    { id: "M-0101", ref: "M-0101", conferenceId: "aap26", ageBand: "6–10", signer: "Parent / legal guardian", signed: "2026-10-03", scope: "Photo + video, all channels", stored: true, clips: 6 },
    { id: "M-0102", ref: "M-0102", conferenceId: "eacd26", ageBand: "11–17", signer: "Parent / legal guardian", signed: "2026-06-04", expires: "2027-06-04", scope: "Photo + video, social media only", stored: true, clips: 3 },
    { id: "M-0103", ref: "M-0103", conferenceId: "op-ballgame27", ageBand: "6–10", signer: "Parent / legal guardian", scope: "Photo + video, all channels", stored: false, clips: 0 },
    { id: "M-0104", ref: "M-0104", conferenceId: "rs-ottawa26", ageBand: "2–5", signer: "Parent / legal guardian", signed: "2026-09-12", scope: "Internal use only (not for posting)", stored: false, clips: 2 },
  ];

  return {
    consents,
    conferences: SAMPLE_CONFERENCES,
    tasks,
    leads: [
      { id: "lead-northfield", name: "Northfield Pediatric Rehab — PT lead", type: "Clinic / hospital", conferenceId: "aap26", stage: "Proposal", value: 68000, next: "2026-12-08", owner: "Mobeen" },
      { id: "lead-iberia", name: "Iberia MedSupply", type: "Distributor", conferenceId: "eacd26", stage: "Demo done", value: 150000, next: "2026-12-15", owner: "Srishti" },
      { id: "lead-osei", name: "University CP lab (research)", type: "Researcher", conferenceId: "aap26", stage: "Contacted", value: 45000, next: "2026-12-01", owner: "Bayne" },
      { id: "lead-f0142", name: "Family ref F-0142", type: "Family (ref only)", conferenceId: "cpa26", stage: "Won", value: 32000, owner: "Jenn C." },
      { id: "lead-coastal", name: "Coastal Children’s Hospital — OT dept", type: "Clinic / hospital", conferenceId: "cpa26", stage: "Won", value: 70000, owner: "Mobeen" },
      { id: "lead-nordic", name: "Nordic Rehab Partners", type: "Distributor", conferenceId: "eacd26", stage: "New", value: 120000, next: "2026-12-10", owner: "Srishti" },
      { id: "lead-prairie", name: "Prairie Therapy Group", type: "Clinic / hospital", conferenceId: "cpa26", stage: "Lost", value: 40000, owner: "Bayne" },
      { id: "lead-f0177", name: "Family ref F-0177", type: "Family (ref only)", conferenceId: "aap26", stage: "Demo done", value: 32000, next: "2026-12-05", owner: "Jenn C." },
      { id: "lead-hellas", name: "Hellas Mobility", type: "Distributor", conferenceId: "eacd26", stage: "Contacted", value: 90000, next: "2026-12-20", owner: "Srishti" },
      { id: "lead-physiatry", name: "Children’s rehab network (physiatry)", type: "Clinician", conferenceId: "aap26", stage: "Proposal", value: 30000, next: "2026-12-11", owner: "Bayne" },
    ],
    contacts: [
      { id: "net-1", name: "Commercial director", role: "Commercial director", org: "Iberia MedSupply", category: "Distributor", region: "Spain / Portugal", conferenceId: "eacd26", strength: "Warm", next: "2026-12-15", goal: "Sign distribution agreement by Q2" },
      { id: "net-2", name: "CEO", role: "CEO", org: "Nordic Rehab Partners", category: "Distributor", region: "Nordics", conferenceId: "eacd26", strength: "New", next: "2026-12-10", goal: "Intro call + territory assessment" },
      { id: "net-3", name: "Business development", role: "Business development", org: "Hellas Mobility", category: "Distributor", region: "Greece", conferenceId: "eacd26", strength: "New", next: "2026-12-20", goal: "Co-exhibit at EACD Athens" },
      { id: "net-4", name: "Principal investigator", role: "Principal investigator", org: "University CP lab", category: "Researcher", region: "USA", conferenceId: "aap26", strength: "Warm", next: "2026-12-01", goal: "Pilot study using Trexo devices" },
      { id: "net-5", name: "Program officer", role: "Grants", org: "Children’s mobility foundation", category: "Funder / payer", region: "Canada", conferenceId: "cpa26", strength: "Warm", next: "2027-01-20", goal: "Family funding pathway" },
    ],
    devices: [
      { id: "bth1", type: "Booth", number: 1, name: "Booth 1", condition: "Wicked awesome", place: "Trexo (Toronto)" },
      { id: "bth2", type: "Booth", number: 2, name: "Booth 2", condition: "Not quite so wicked", place: "Trexo (Toronto)" },
      { id: "bth3", type: "Booth", number: 3, name: "Booth 3", condition: "Kinda crappy", place: "Trexo (Toronto)" },
      { id: "tpx1", type: "THEO", number: 1, name: "THEO 1", condition: "Great shape", place: "New York, US", bookedForId: "csm27" },
      { id: "tpx2", type: "THEO", number: 2, name: "THEO 2", condition: "Great shape", place: "Chicago, US" },
      { id: "tpx3", type: "THEO", number: 3, name: "THEO 3", condition: "OK shape", place: "Chicago, US" },
      { id: "tro1", type: "TRO", number: 1, name: "TRO 1", condition: "Great shape", place: "London, UK", bookedForId: "eacd27" },
      { id: "tro2", type: "TRO", number: 2, name: "TRO 2", condition: "OK shape", place: "Paris, France" },
      { id: "tro3", type: "TRO", number: 3, name: "TRO 3", condition: "Probably needs updating", place: "London, UK" },
      { id: "v11", type: "V1", number: 1, name: "V1 1", place: "Trexo (Toronto)" },
      { id: "v12", type: "V1", number: 2, name: "V1 2", place: "Trexo (Toronto)" },
      { id: "v13", type: "V1", number: 3, name: "V1 3", place: "Trexo (Toronto)" },
    ],
    shipments,
    printOrders,
    bookings,
    clearances: (["United States (FDA)", "Canada (Health Canada)", "European Union (EU MDR)", "United Kingdom (UKCA / MHRA)", "Mexico (COFEPRIS)"] as const).flatMap((region) =>
      (["Trexo Home", "Trexo Plus"] as const).map((product) => ({ id: `clr-${region.slice(0, 6)}-${product}`, region, product, status: "To confirm" as const, signage: "To confirm" })),
    ),
    claims: (["United States (FDA)", "Canada (Health Canada)", "European Union (EU MDR)", "United Kingdom (UKCA / MHRA)", "Mexico (COFEPRIS)"] as const).flatMap((jurisdiction) =>
      (["Trexo Home", "Trexo Plus"] as const).map((product, i) => ({
        id: `clm-${jurisdiction.slice(0, 6)}-${product}`,
        jurisdiction,
        product,
        claim: `SAMPLE — placeholder wording. RA replaces this with the approved claim for ${product} in ${jurisdiction}.`,
        disclaimer: "SAMPLE — placeholder disclaimer.",
        literatureIds: [i === 0 ? "lit1" : "lit2"],
        status: "Sample (not approved)" as const,
      })),
    ),
    literature: [
      { id: "lit1", title: "SAMPLE — Clinician one-pager", docNo: "TPX-LIT-001", rev: "A" },
      { id: "lit2", title: "SAMPLE — Family brochure", docNo: "TPX-LIT-002", rev: "B" },
      { id: "lit3", title: "SAMPLE — Distributor partnership sheet", docNo: "TPX-LIT-003", rev: "A" },
    ],
    promoSends: PROMO_SCHEDULE.filter(([o]) => o === -90 || o === -60).map(([o]) => ({ id: `csm27|${o}`, conferenceId: "csm27", offset: o, sent: true })),
    social,
    orders: [
      { id: "ord-northfield", leadId: "lead-northfield", path: "Clinic / hospital", completed: ["Decision-maker and budget holder identified", "Clinical evaluation or trial period", "Vendor registration / procurement forms"], owner: "Mobeen" },
      { id: "ord-iberia", leadId: "lead-iberia", path: "Distributor", completed: ["NDA signed", "Territory & reimbursement assessment"], owner: "Srishti" },
      { id: "ord-f0177", leadId: "lead-f0177", path: "Family via clinic", completed: [], owner: "Jenn C." },
    ],
    expenses: SAMPLE_EXPENSES,
    settings: DEFAULT_SETTINGS,
  };
}

export const SAMPLE: Dataset = buildSample();
