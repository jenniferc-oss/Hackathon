import { alerts } from "./alerts";
import { phiFlag, PLATFORMS } from "./forms";
import { impact } from "./impact";
import { confCountry, countryName } from "./countries";
import { ORDER_PATHS } from "./templates";
import { LEAD_STAGES, type Dataset, type Department, type ISODate } from "./types";

/** What Copilot sees: the dashboard's own records, already free of patient details (families are reference codes). */
export interface Snapshot {
  today: ISODate;
  team: string[];
  conferences: { id: string; short: string; city?: string; start: ISODate; end: ISODate; status: string; kind: string }[];
  alerts: string[];
  openTasks: [string, string, string, string][];
  leads: { id: string; name: string; type: string; event: string; stage: string; value?: number; next?: string; owner?: string }[];
  network: [string, string, string, string, string, string][];
  demoBookings: { event: string; booked: number; clinicianReview: number }[];
  social: [string, string, string, string, string][];
  devices: [string, string, string][];
  shipping: [string, string, string, string][];
  print: [string, string, string, string, number | string][];
  orderReadiness: { lead: string; path: string; done: string; next: string }[];
  impact: { event: string; country: string; cost: number; leads: number; demos: number; salesWon: number; revenueWon: number; pipeline: number; roi: number | null }[];
}

export function snapshot(d: Dataset, today: ISODate): Snapshot {
  const cn = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "";
  return {
    today,
    team: d.settings.team,
    conferences: d.conferences.map((c) => ({ id: c.id, short: c.short, city: c.city, start: c.start, end: c.end, status: c.status, kind: c.kind ?? "Conference" })),
    alerts: alerts(d, today).slice(0, 40).map((a) => `${a.late ? "OVERDUE " : ""}${a.date} ${a.text} [${a.dept}${a.owner ? `, ${a.owner}` : ""}]`),
    openTasks: d.tasks.filter((t) => !t.done).map((t) => [t.title, cn(t.conferenceId), t.due ?? "", t.owner ?? ""]),
    leads: d.leads.map((l) => ({ id: l.id, name: l.name, type: l.type, event: cn(l.conferenceId), stage: l.stage, value: l.value, next: l.next, owner: l.owner })),
    network: d.contacts.map((n) => [n.name, n.org ?? "", n.category ?? "", cn(n.conferenceId), n.strength ?? "", n.next ?? ""]),
    demoBookings: d.conferences
      .map((c) => {
        const b = d.bookings.filter((x) => x.conferenceId === c.id && x.status !== "Cancelled");
        return { event: c.short, booked: b.length, clinicianReview: b.filter((x) => x.screening === "Clinician review").length };
      })
      .filter((x) => x.booked),
    social: d.social.map((x) => [x.date ?? "", x.platform ?? "", cn(x.conferenceId), x.status, x.title]),
    devices: d.devices.map((x) => [x.name, x.condition ?? "", x.bookedForId ? cn(x.bookedForId) : "in storage"]),
    shipping: d.shipments.map((x) => [x.item, cn(x.conferenceId), x.shipBy ?? "", x.status]),
    print: d.printOrders.map((x) => [x.item, cn(x.conferenceId), x.orderBy ?? "", x.status, x.cost ?? ""]),
    orderReadiness: d.orders.map((o) => {
      const steps = ORDER_PATHS[o.path] ?? [];
      return { lead: d.leads.find((l) => l.id === o.leadId)?.name ?? "", path: o.path, done: `${steps.filter((s) => o.completed.includes(s)).length}/${steps.length}`, next: steps.find((s) => !o.completed.includes(s)) ?? "ready" };
    }),
    impact: d.conferences
      .map((c) => ({ c, r: impact(c, d) }))
      .filter(({ r }) => r.cost || r.leads)
      .map(({ c, r }) => ({ event: c.short, country: countryName(confCountry(c)), cost: r.cost, leads: r.leads, demos: r.demos, salesWon: r.salesWon, revenueWon: r.won, pipeline: r.pipeline, roi: r.roi == null ? null : Math.round(r.roi * 100) / 100 })),
  };
}

export const COPILOT_SYSTEM = `You help the events team at Trexo Robotics, a Canadian company making robotic gait-training devices for children with mobility disabilities. The data you get contains no patient identifiers; never invent any. Be concise and practical.
You are Copilot inside the team's conference dashboard. Answer only from DATA in the latest message; if the data doesn't cover something, say so. Be brief: short bullets, dates like "Feb 4", money in CAD. Use the tools only when the user asks you to add or change something, then say what you changed. You cannot send emails, post to social media or contact anyone; you can only draft text for a person to review. Never ask for or record patient names or health details; if the user offers them, say they belong in the compliant intake system. Do not use markdown headings or tables.`;

export const SUGGESTIONS = [
  "What’s overdue, and who owns it?",
  "What do we need to do for APTA CSM in the next 30 days?",
  "Which distributor leads need a follow-up this week?",
  "Which past conference gave the best return?",
  "Add a task to book hotels for AACPDM, owner Srishti, due June 1",
];

export const PAGES: Record<string, string> = {
  home: "/home", overview: "/", events: "/events", map: "/conferences", conferences: "/conferences", roadshows: "/roadshows", opportunities: "/opportunities",
  devices: "/devices", consent: "/consent", promo: "/promo", social: "/social", demos: "/demos", screener: "/screener", shipping: "/shipping",
  checklist: "/checklist", crm: "/leads", leads: "/leads", network: "/network", impact: "/impact", orders: "/orders", claims: "/claims", setup: "/setup", tools: "/tools",
};

const DATE = { type: "string", description: "YYYY-MM-DD" } as const;
export const COPILOT_TOOLS = [
  { name: "add_task", description: "Add a to-do task to the checklist.", input_schema: { type: "object" as const, properties: { title: { type: "string" }, conference: { type: "string", description: "conference short name or id" }, due: DATE, owner: { type: "string" } }, required: ["title", "conference", "due"] } },
  { name: "update_lead", description: "Change a lead’s stage and/or next follow-up date.", input_schema: { type: "object" as const, properties: { lead: { type: "string", description: "part of the lead name" }, stage: { type: "string", enum: [...LEAD_STAGES] }, next: DATE }, required: ["lead"] } },
  { name: "add_social_post", description: "Add a social media post idea to the calendar.", input_schema: { type: "object" as const, properties: { conference: { type: "string" }, platform: { type: "string", enum: [...PLATFORMS] }, date: DATE, title: { type: "string" } }, required: ["conference", "platform", "date", "title"] } },
  { name: "open_page", description: "Open a page of the dashboard for the user.", input_schema: { type: "object" as const, properties: { page: { type: "string", enum: Object.keys(PAGES) } }, required: ["page"] } },
];

/** A change Copilot asks for. The browser applies it to the viewer's edits. */
export type CopilotAction =
  | { kind: "add"; coll: "tasks" | "social"; rec: Record<string, unknown>; label: string }
  | { kind: "update"; coll: "leads"; id: string; patch: Record<string, unknown>; label: string }
  | { kind: "open"; href: string; label: string };

const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

function findConf(s: Snapshot, q: unknown) {
  const k = str(q).toLowerCase();
  if (!k) return undefined;
  return s.conferences.find((c) => c.id.toLowerCase() === k) ?? s.conferences.find((c) => c.short.toLowerCase() === k) ?? s.conferences.find((c) => c.short.toLowerCase().includes(k));
}

function noPhi(...texts: string[]) {
  for (const t of texts) {
    const why = phiFlag(t);
    if (why) throw new Error(`That looks like ${why}. Patient details stay in the approved system, not this app.`);
  }
}

/** Check one tool call against the snapshot and turn it into an action. Throws with a reason Claude can read. */
export function toolAction(name: string, input: Record<string, unknown>, s: Snapshot, dept?: Department | ""): CopilotAction {
  switch (name) {
    case "add_task": {
      const c = findConf(s, input.conference);
      if (!c) throw new Error(`No conference matches ${str(input.conference)}`);
      if (!isDate(input.due)) throw new Error("due must be YYYY-MM-DD");
      const title = str(input.title);
      const owner = str(input.owner, 60);
      if (!title) throw new Error("title is required");
      noPhi(title, owner);
      const rec: Record<string, unknown> = { title, conferenceId: c.id, due: input.due, done: false, category: dept || "Admin" };
      if (owner) rec.owner = owner;
      return { kind: "add", coll: "tasks", rec, label: `Added task: ${title} (${c.short}, due ${input.due})` };
    }
    case "update_lead": {
      const q = str(input.lead).toLowerCase();
      const hits = q ? s.leads.filter((l) => l.name.toLowerCase().includes(q)) : [];
      if (hits.length !== 1) throw new Error(hits.length ? "Several leads match; be more specific" : "No lead matches");
      const patch: Record<string, unknown> = {};
      if (input.stage != null) {
        if (!(LEAD_STAGES as readonly string[]).includes(String(input.stage))) throw new Error(`stage must be one of ${LEAD_STAGES.join(", ")}`);
        patch.stage = input.stage;
      }
      if (input.next != null) {
        if (!isDate(input.next)) throw new Error("next must be YYYY-MM-DD");
        patch.next = input.next;
      }
      if (!Object.keys(patch).length) throw new Error("Nothing to change");
      return { kind: "update", coll: "leads", id: hits[0].id, patch, label: `Updated lead: ${hits[0].name}${patch.stage ? ` → ${patch.stage}` : ""}${patch.next ? `, next ${patch.next}` : ""}` };
    }
    case "add_social_post": {
      const c = findConf(s, input.conference);
      if (!c) throw new Error("No conference matches");
      if (!isDate(input.date)) throw new Error("date must be YYYY-MM-DD");
      if (!(PLATFORMS as readonly string[]).includes(String(input.platform))) throw new Error(`platform must be one of ${PLATFORMS.join(", ")}`);
      const title = str(input.title);
      if (!title) throw new Error("title is required");
      noPhi(title);
      return { kind: "add", coll: "social", rec: { title, conferenceId: c.id, platform: input.platform, date: input.date, time: "12:00", status: "Idea" }, label: `Added ${input.platform} post idea for ${c.short} on ${input.date}` };
    }
    case "open_page": {
      const href = PAGES[str(input.page)];
      if (!href) throw new Error("Unknown page");
      return { kind: "open", href, label: `Opened ${str(input.page)}` };
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

/** Reason a question can't be sent, or "". */
export function questionBlock(q: string): string {
  const why = phiFlag(q);
  return why ? `That looks like ${why}. Copilot can’t take patient details: keep them in the approved system and ask again without them.` : "";
}
