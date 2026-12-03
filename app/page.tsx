import Link from "next/link";
import { getDataset } from "@/lib/data";
import { alerts } from "@/lib/domain/alerts";
import { todayIn } from "@/lib/domain/dates";
import { costOf } from "@/lib/domain/costs";
import { confRegion, deviceClashes } from "@/lib/domain/logistics";
import { fmtDate, money } from "@/lib/domain/format";
import { AlertRow, Kpi, Pill } from "./ui";
import { ConferenceMap } from "./conference-map";
import { CountryChips } from "./country-chips";
import { CountryTag } from "./flag";
import { confCountry } from "@/lib/domain/countries";

export const dynamic = "force-dynamic";

export default async function Overview() {
  const d = await getDataset();
  const today = todayIn();
  const upcoming = d.conferences.filter((c) => c.status !== "Done" && c.end >= today);
  const booked = upcoming.filter((c) => c.status === "Booked");
  const due = alerts(d, today);
  const open = d.leads.filter((l) => l.stage !== "Won" && l.stage !== "Lost");
  const clashes = deviceClashes(d.devices, d.shipments, d.conferences);
  const next = booked[0];
  return (
    <>
      <h1>Season overview</h1>
      <p className="sub">Every conference this season, what is due in the next week, and where the pipeline stands.</p>
      <div className="kpis">
        <Kpi n={upcoming.length} l="Upcoming events" />
        <Kpi n={booked.length} l="Booked" />
        <Kpi n={due.filter((a) => a.late).length} l="Overdue items" />
        <Kpi n={money(open.reduce((s, l) => s + (l.value ?? 0), 0))} l="Open pipeline" />
        <Kpi n={money(booked.reduce((s, c) => s + costOf(c, d.expenses), 0))} l="Committed spend" />
      </div>
      {upcoming.length > 0 && (
        <>
          <div className="row" style={{ margin: "4px 0 6px" }}>
            <b>Where we’re headed this season</b>
            <span style={{ color: "var(--mut)", fontSize: 14 }}>Click a flag to see its events</span>
          </div>
          <CountryChips events={upcoming} />
        </>
      )}
      <h2>Where we’re going</h2>
      <p className="sub" style={{ marginBottom: 10 }}>
        Each conference shows the Trexo device in a ring coloured by status (green booked, blue planned, amber considering, grey done), with its number in date order;
        dashed routes run from home base (Toronto area) to each upcoming event. Click a station to open its details, clearances and equipment.
      </p>
      <ConferenceMap conferences={d.conferences} devices={d.devices} today={today} />
      {clashes.length > 0 && (
        <p className="note warn">
          Device clash: {clashes.map((c) => `${c.device} is on ${c.a} and ${c.b}`).join("; ")}.
        </p>
      )}
      <div className="grid2">
        <section>
          <h2>Due in the next 7 days</h2>
          <div className="list">{due.length ? due.slice(0, 15).map((a, i) => <AlertRow key={i} a={a} />) : <p className="note">Nothing due this week.</p>}</div>
          {due.length > 15 && <p className="note">{due.length - 15} more on the checklist.</p>}
        </section>
        <section>
          <h2>Upcoming</h2>
          <div className="list">
            {upcoming.map((c) => (
              <Link key={c.id} href={`/conferences/${c.id}`} className="card" style={{ textDecoration: "none", color: "inherit" }}>
                <div className="row">
                  <strong>{c.short}</strong>
                  <span className="sp" />
                  <Pill s={c.status} />
                </div>
                <div style={{ marginTop: 4 }}><CountryTag code={confCountry(c)} /></div>
                <div style={{ fontSize: 14, color: "var(--mut)" }}>
                  {fmtDate(c.start)}–{fmtDate(c.end)} · {c.city} · {confRegion(c)}
                  {c.id === next?.id ? " · next booked" : ""}
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
