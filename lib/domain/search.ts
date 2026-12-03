// Search across pages and records (the prototype's Ctrl K search).
import { confCountry, countryCode, countryName } from "./countries";
import { fmtDate } from "./format";
import { confRegion } from "./logistics";
import type { Coll } from "./overlay";
import type { Dataset } from "./types";

export interface SearchItem {
  group: string;
  title: string;
  sub: string;
  href: string;
  edit?: { k: Exclude<Coll, "promoSends">; id: string };
  flag?: ReturnType<typeof countryCode>;
  q: string; // lower-case haystack
}

export function searchIndex(d: Dataset, pages: Record<string, [string, string]>): SearchItem[] {
  const out: SearchItem[] = [];
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "";
  const J = (a: (string | number | false | undefined | null)[]) => a.filter(Boolean).join(" · ");
  const P = (group: string, title: string, sub: string, href: string, more = "", edit?: SearchItem["edit"], flag?: SearchItem["flag"]) =>
    out.push({ group, title: title || "—", sub, href, edit, flag, q: `${title} ${sub} ${more}`.toLowerCase() });

  for (const [href, [l, desc]] of Object.entries(pages)) P("Pages", l, desc, href);
  for (const c of d.conferences) {
    const k = confCountry(c);
    P("Conferences & events", c.short, J([c.start.slice(0, 4), c.city, k && countryName(k), c.status]), `/conferences/${c.id}`, J([c.name, c.venue, c.audience, c.kind, confRegion(c)]), undefined, k);
  }
  for (const t of d.tasks) P("Tasks", t.title, J([cname(t.conferenceId), t.due && `due ${fmtDate(t.due)}`, t.owner, t.done && "done"]), "/checklist", t.category ?? "", { k: "tasks", id: t.id });
  for (const l of d.leads) P("Leads", l.name, J([l.type, l.stage, cname(l.conferenceId), l.owner]), "/leads", "", { k: "leads", id: l.id });
  for (const n of d.contacts) P("Contacts", n.name, J([n.role, n.org, n.category, n.region]), "/network", n.goal ?? "", { k: "contacts", id: n.id });
  for (const x of d.devices) {
    const c = d.conferences.find((o) => o.id === x.bookedForId);
    P("Devices", x.name, J([x.condition, x.place, c ? `booked for ${c.short}` : "in storage"]), "/devices", x.type, { k: "devices", id: x.id }, countryCode(x.place));
  }
  for (const b of d.bookings) P("Demo bookings", b.ref, J([cname(b.conferenceId), `${fmtDate(b.date)} ${b.time}`, b.screening, b.status]), `/demos?c=${b.conferenceId ?? ""}`, "", { k: "bookings", id: b.id });
  for (const x of d.social) P("Social posts", x.title, J([x.platform, cname(x.conferenceId), x.date && fmtDate(x.date), x.status]), "/social", "", { k: "social", id: x.id });
  for (const x of d.shipments) P("Shipments", x.item, J([cname(x.conferenceId), x.direction, x.shipBy && `ship by ${fmtDate(x.shipBy)}`, x.status]), "/shipping", J([x.carrier, x.tracking]), { k: "shipments", id: x.id });
  for (const x of d.printOrders) P("Print orders", x.item, J([cname(x.conferenceId), x.orderBy && `order by ${fmtDate(x.orderBy)}`, x.status]), "/shipping", x.vendor ?? "", { k: "printOrders", id: x.id });
  return out;
}

/** Every word must match; titles that start with the first word and pages rank first. Empty query lists pages. */
export function searchRun(items: SearchItem[], query: string, limit = 40): SearchItem[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items.filter((x) => x.group === "Pages");
  const hits = items
    .filter((x) => words.every((w) => x.q.includes(w)))
    .map((x) => ({ x, s: (x.title.toLowerCase().startsWith(words[0]) ? 0 : 1) + (x.group === "Pages" ? 0 : 0.5) }))
    .sort((a, b) => a.s - b.s)
    .map((o) => o.x)
    .slice(0, limit);
  const order: string[] = [];
  for (const h of hits) if (!order.includes(h.group)) order.push(h.group);
  return order.flatMap((g) => hits.filter((h) => h.group === g));
}
