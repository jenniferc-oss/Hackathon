// Shared pieces for the marketing-opportunity tabs (all events, conferences, roadshows, other opportunities).
import Link from "next/link";
import type { Conference, Dataset, ISODate } from "@/lib/domain/types";
import { eventStats, isLive } from "@/lib/domain/events";
import { daysBetween } from "@/lib/domain/dates";
import { fmtDateYear } from "@/lib/domain/format";
import { confCountry } from "@/lib/domain/countries";
import { Flag } from "./flag";
import { Pill } from "./ui";
import { EditButton } from "./data-provider";

const SEG: [string, string][] = [["/events", "All"], ["/conferences", "Conferences"], ["/roadshows", "Roadshows"], ["/opportunities", "Other opportunities"]];

export function EventSeg({ on }: { on: string }) {
  return (
    <nav className="seg" aria-label="Marketing opportunities" style={{ marginBottom: 14 }}>
      {SEG.map(([href, label]) => (
        <Link key={href} href={href} className={on === href ? "on" : ""} aria-current={on === href ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}

export function EventCard({ c, d, today, children }: { c: Conference; d: Dataset; today: ISODate; children?: React.ReactNode }) {
  const s = eventStats(c, d);
  return (
    <div className="card">
      <div className="row">
        <span className="ctry"><Flag code={confCountry(c)} h={14} /><Link href={`/conferences/${c.id}`}><b>{c.short}</b></Link></span>
        <Pill s={c.status} />
        <span className="sp" />
        {isLive(c, today) && <span style={{ fontSize: 14, color: "var(--mut)" }}>{daysBetween(today, c.start)} days away</span>}
        <EditButton k="conferences" id={c.id} />
      </div>
      <div style={{ fontSize: 14 }}>
        {c.name}
        <br />
        {fmtDateYear(c.start)}{c.end && c.end !== c.start ? ` – ${fmtDateYear(c.end)}` : ""} · {c.city}{c.venue ? ` · ${c.venue}` : ""}
      </div>
      {children}
      <div style={{ fontSize: 14, color: "var(--mut)", marginTop: 4 }}>
        {s.openTasks} open tasks · {s.demos} demos · {s.leads} leads · {s.devices.length ? s.devices.join(", ") : "no device assigned"}
      </div>
    </div>
  );
}
