// Department views: ported from the prototype's DEPTS, DCOL and department KPIs (DK).
// Each department sees its own tabs; Overview and Checklist stay shared with everyone.
import { addDays } from "./dates";
import { alerts } from "./alerts";
import { costOf } from "./costs";
import { money, fmtDate } from "./format";
import { PROMO_SCHEDULE, ORDER_PATHS } from "./templates";
import { DEPARTMENTS, type Dataset, type Department, type ISODate } from "./types";

export const DEPT_COOKIE = "ccc-dept";

export interface DeptDef {
  tabs: string[]; // app routes, in menu order
  blurb: string;
  colour: string;
}

// Same tabs and order as the prototype (events = /events, map = /conferences, opps = /opportunities, crm = /leads).
export const DEPTS: Record<Department, DeptDef> = {
  Marketing: { tabs: ["/events", "/conferences", "/roadshows", "/opportunities", "/claims", "/promo", "/social", "/consent", "/shipping", "/impact"], blurb: "Promo sends, social posts, print orders, roadshow invites and marketing opportunities.", colour: "#e6261f" },
  Sales: { tabs: ["/events", "/conferences", "/roadshows", "/leads", "/network", "/orders", "/impact"], blurb: "Leads, contacts and orders coming out of every conference.", colour: "#0a5cff" },
  Logistics: { tabs: ["/conferences", "/roadshows", "/shipping", "/devices", "/checklist"], blurb: "Shipments, devices and travel for every conference, roadshow and event.", colour: "#b07c00" },
  Clinical: { tabs: ["/events", "/conferences", "/roadshows", "/demos", "/consent", "/screener", "/devices"], blurb: "Booth demos, screening and demo devices.", colour: "#00a05a" },
  Admin: { tabs: ["/", "/events", "/conferences", "/roadshows", "/opportunities", "/claims", "/impact", "/checklist", "/setup"], blurb: "Bookings, budget and the season as a whole.", colour: "#5b6470" },
};

/** Tabs shown indented under "Marketing opportunities" when it is in the same menu. */
export const EVENT_SUBTABS = ["/conferences", "/roadshows", "/opportunities"];


// [label, tooltip] per route: tooltips follow the prototype's tab descriptions.
export const TABS: Record<string, [string, string]> = {
  "/": ["Season overview", "The season map and what is due at a glance"],
  "/events": ["Marketing opportunities", "Conferences, roadshows and other opportunities in one list"],
  "/conferences": ["Conferences", "Where and when every conference is, filterable by country"],
  "/roadshows": ["Roadshows", "Demo days at partner clinics"],
  "/opportunities": ["Other opportunities", "Games, community events and media moments"],
  "/promo": ["Promo timing", "Email and promo send schedule"],
  "/consent": ["Consent & media", "Media consent by reference code, folders and the posts that use it"],
  "/setup": ["Setup", "Team, demo hours, transit days"],
  "/checklist": ["Alerts & checklist", "Everything due, by conference"],
  "/impact": ["Impact", "Full event costs, lead-to-sale conversion and ROI by country"],
  "/demos": ["Demo booking", "Booth demo slots"],
  "/screener": ["Eligibility screener", "Pre-demo eligibility questions"],
  "/devices": ["Devices & availability", "Where each device is and if it is free"],
  "/shipping": ["Shipping & printing", "Shipments and print orders"],
  "/social": ["Social media", "Strategy, phased post plans, compliance checks and results"],
  "/leads": ["Sales & CRM", "Leads by stage"],
  "/orders": ["Order readiness", "What a lead needs before ordering"],
  "/network": ["Networking", "Distributors, clinicians, partners"],
  "/claims": ["Claims & clearances", "Approved claims and where each device is cleared"],
};

export const SHARED_TABS = ["/", "/checklist"];

export const asDept = (v?: string | null): Department | "" => ((DEPARTMENTS as readonly string[]).includes(v ?? "") ? (v as Department) : "");

/** Shared tabs a department doesn't already have in its own list. */
export const sharedFor = (dept: Department) => SHARED_TABS.filter((t) => !DEPTS[dept].tabs.includes(t));

export type DeptKpi = [value: string | number, label: string, colour: string];

/** A device or booth counts as busy when it is booked for an event that hasn't ended yet. */
const busy = (d: Dataset, today: ISODate) => (dev: Dataset["devices"][number]) => {
  const c = dev.bookedForId ? d.conferences.find((x) => x.id === dev.bookedForId) : undefined;
  return !!c && c.end >= today;
};

export function deptKpis(dept: Department, d: Dataset, today: ISODate): DeptKpi[] {
  const in30 = addDays(today, 30);
  const upcoming = d.conferences.filter((c) => c.status !== "Done" && c.end >= today);
  const openTasks = (cat: Department) => d.tasks.filter((t) => t.category === cat && !t.done).length;
  const isBusy = busy(d, today);
  switch (dept) {
    case "Marketing": {
      const sent = new Set(d.promoSends.filter((p) => p.sent).map((p) => `${p.conferenceId}|${p.offset}`));
      const promo = upcoming
        .filter((c) => c.kind !== "Opportunity")
        .reduce((n, c) => n + PROMO_SCHEDULE.filter(([o]) => { const x = addDays(c.start, o); return !sent.has(`${c.id}|${o}`) && x >= today && x <= in30; }).length, 0);
      return [
        [d.social.filter((x) => x.date && x.date >= today && x.date <= in30).length, "posts in the next 30 days", "var(--blue)"],
        [d.social.filter((x) => x.date && x.date >= today && x.status !== "Scheduled" && x.status !== "Posted").length, "upcoming posts not yet scheduled", "var(--amber)"],
        [promo, "promo sends due in 30 days", "var(--green)"],
        [d.printOrders.filter((p) => p.status === "To design" || p.status === "In design").length, "print items not yet ordered", "var(--red)"],
      ];
    }
    case "Sales": {
      const open = d.leads.filter((l) => l.stage !== "Won" && l.stage !== "Lost");
      const inProgress = d.orders.filter((o) => (ORDER_PATHS[o.path] ?? []).some((s) => !o.completed.includes(s))).length;
      return [
        [open.length, "open leads", "var(--blue)"],
        [money(open.reduce((s, l) => s + (l.value ?? 0), 0)), "open pipeline", "var(--green)"],
        [open.filter((l) => l.next && l.next <= addDays(today, 7)).length, "follow-ups due in 7 days", "var(--amber)"],
        [inProgress, "orders in progress", "var(--ink)"],
      ];
    }
    case "Logistics": {
      const out = d.shipments.filter((s) => s.direction === "Outbound" && (s.status === "Not started" || s.status === "Packed"));
      const next = out.map((s) => s.shipBy).filter(Boolean).sort()[0];
      return [
        [out.length, "outbound shipments not sent", "var(--amber)"],
        [next ? fmtDate(next) : "—", "next ship-by date", "var(--red)"],
        [`${d.devices.filter((x) => !isBusy(x)).length} / ${d.devices.length}`, "devices & booths available", "var(--green)"],
        [openTasks("Logistics"), "open logistics tasks", "var(--blue)"],
      ];
    }
    case "Clinical": {
      const b = d.bookings.filter((x) => x.status !== "Cancelled" && x.date >= today);
      const dv = d.devices.filter((x) => x.type !== "Booth");
      return [
        [b.length, "upcoming demos booked", "var(--blue)"],
        [b.filter((x) => x.screening === "Clinician review").length, "need clinician review", "var(--amber)"],
        [`${dv.filter((x) => !isBusy(x)).length} / ${dv.length}`, "demo devices available", "var(--green)"],
        [openTasks("Clinical"), "open clinical tasks", "var(--ink)"],
      ];
    }
    case "Admin":
      return [
        [`${upcoming.filter((c) => c.status === "Booked").length} / ${upcoming.length}`, "conferences booked", "var(--green)"],
        [alerts(d, today).filter((a) => a.late).length, "overdue items, all teams", "var(--red)"],
        [money(upcoming.reduce((s, c) => s + costOf(c, d.expenses), 0)), "budgeted cost, upcoming shows", "var(--ink)"],
        [openTasks("Admin"), "open admin tasks", "var(--blue)"],
      ];
  }
}
