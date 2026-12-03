import { addDays } from "./dates";
import { PROMO_SCHEDULE } from "./templates";
import type { Dataset, Department, ISODate } from "./types";

export interface Alert {
  date: ISODate;
  text: string;
  href: string;
  dept: Department;
  owner?: string;
  late: boolean;
}

/** What needs attention in the next 7 days (3 for sales follow-ups), overdue included. Ported from the prototype. */
export function alerts(d: Dataset, today: ISODate): Alert[] {
  const out: Alert[] = [];
  const soon = addDays(today, 7);
  const conf = new Map(d.conferences.map((c) => [c.id, c]));
  const cname = (id?: string) => (id && conf.get(id)?.short) || "—";
  const A = (date: ISODate, text: string, href: string, dept: Department, owner?: string) =>
    out.push({ date, text, href, dept, owner, late: date < today });

  for (const t of d.tasks)
    if (!t.done && t.due && t.due <= soon)
      A(t.due, `${t.title} — ${cname(t.conferenceId)}`, "/checklist", t.category ?? "Admin", t.owner);

  const sent = new Set(d.promoSends.filter((p) => p.sent).map((p) => `${p.conferenceId}|${p.offset}`));
  for (const c of d.conferences) {
    if (c.status === "Done" || c.end < today || c.kind === "Opportunity") continue;
    for (const [o, label] of PROMO_SCHEDULE) {
      const date = addDays(c.start, o);
      if (!sent.has(`${c.id}|${o}`) && date <= soon && date >= addDays(today, -30))
        A(date, `Promo: ${label} — ${c.short}`, `/conferences/${c.id}`, "Marketing");
    }
  }
  for (const p of d.printOrders)
    if ((p.status === "To design" || p.status === "In design") && p.orderBy && p.orderBy <= soon)
      A(p.orderBy, `Order print: ${p.item} — ${cname(p.conferenceId)}`, "/shipping", "Marketing");
  for (const s of d.shipments)
    if (s.direction === "Outbound" && (s.status === "Not started" || s.status === "Packed") && s.shipBy && s.shipBy <= soon)
      A(s.shipBy, `Ship: ${s.item} — ${cname(s.conferenceId)}`, "/shipping", "Logistics");
  for (const x of d.social)
    if (x.status !== "Scheduled" && x.status !== "Posted" && x.date && x.date <= soon)
      A(x.date, `Social: ${x.platform ?? ""} — ${x.title}`, "/social", "Marketing", x.owner);
  for (const l of d.leads)
    if (l.stage !== "Won" && l.stage !== "Lost" && l.next && l.next <= addDays(today, 3))
      A(l.next, `Follow up: ${l.name}`, "/leads", "Sales", l.owner);
  for (const n of d.contacts)
    if (n.next && n.next <= addDays(today, 3)) A(n.next, `Touchpoint: ${n.name} (${n.org ?? ""})`, "/network", "Sales");

  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
