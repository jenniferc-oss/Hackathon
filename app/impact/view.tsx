"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { COST_GROUPS, costOf, countryOf, expensesFor, groupSum, yearOf } from "@/lib/domain/costs";
import { impact, impactByCountry, roiAsOf, roiMonths } from "@/lib/domain/impact";
import { EXPENSE_CATEGORIES, type Conference, type Dataset } from "@/lib/domain/types";
import { fmtDate, money, pct, times } from "@/lib/domain/format";
import { QueryPicker } from "../event-picker";
import { Kpi, Pill } from "../ui";
import { RoiMap } from "./roi-map";
import { AddButton, EditButton } from "../data-provider";
import { TripCalculator } from "./trip-calculator";


const VIEWS = [["events", "By event"], ["country", "By country"], ["costs", "Costs"]] as const;
type View = (typeof VIEWS)[number][0];

export function ImpactPageView({ sp }: { sp: { view?: string; year?: string; c?: string } }) {
  const view: View = VIEWS.some(([k]) => k === sp.view) ? (sp.view as View) : "events";
  const { d } = useData();
  const years = [...new Set(d.conferences.map(yearOf))].filter(Boolean).sort();
  const year = years.includes(sp.year ?? "") ? sp.year! : "";
  const evs = d.conferences.filter((c) => !year || yearOf(c) === year);
  const qs = (v: string) => `/impact?view=${v}${year ? `&year=${year}` : ""}`;
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <nav className="seg" aria-label="Impact views">
          {VIEWS.map(([k, l]) => <Link key={k} href={qs(k)} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined}>{l}</Link>)}
        </nav>
        <span className="sp" />
        <Suspense>
          <QueryPicker param="year" label="Year" value={year} options={[{ id: "", label: "All years" }, ...years.map((y) => ({ id: y, label: y }))]} />
        </Suspense>
      </div>
      {view === "country" ? <ByCountry d={d} evs={evs} year={year} /> : view === "costs" ? <Costs d={d} evs={evs} cid={sp.c} /> : <ByEvent d={d} evs={evs} />}
    </>
  );
}

function ByEvent({ d, evs }: { d: Dataset; evs: Conference[] }) {
  const rows = evs.map((c) => ({ c, r: impact(c, d) })).filter(({ r }) => r.cost || r.leads || r.scans);
  const T = rows.reduce((a, { r }) => ({ cost: a.cost + r.cost, leads: a.leads + r.leads, won: a.won + r.salesWon, rev: a.rev + r.won }), { cost: 0, leads: 0, won: 0, rev: 0 });
  return (
    <>
      <h1>Impact by event</h1>
      <p className="sub">Success is measured by sales, not booth traffic. For each event: its full cost, the visitors and leads it brought, how many leads became sales, and the return on what we spent. <span className="tag">sample costs and leads</span></p>
      <div className="kpis">
        <Kpi n={money(T.cost)} l="total cost" />
        <Kpi n={T.won} l={`sales won from ${T.leads} leads`} />
        <Kpi n={pct(T.leads ? T.won / T.leads : null)} l="lead → sale conversion" />
        <Kpi n={times(T.cost ? T.rev / T.cost : null)} l={`return on spend · ${money(T.rev)} won`} />
      </div>
      <div className="scroll"><table>
        <thead><tr><th>Event</th><th>Country</th><th className="n">Total cost</th><th className="n">Visitors</th><th className="n">Demos</th><th className="n">Leads</th><th className="n">Sales won</th><th className="n">Lead → sale</th><th className="n">Revenue won</th><th className="n">ROI</th><th className="n">Cost per sale</th><th className="n">Open pipeline</th></tr></thead>
        <tbody>
          {rows.map(({ c, r }) => (
            <tr key={c.id}>
              <td><Link href={`/impact?view=costs&c=${c.id}`}><b>{c.short}</b></Link> <Pill s={c.status} /></td>
              <td>{countryOf(c)}</td>
              <td className="n">{money(r.cost)}{expensesFor(c, d.expenses).length ? null : <><br /><small style={{ color: "var(--mut)" }}>not itemised</small></>}</td>
              <td className="n">{r.scans || "—"}</td><td className="n">{r.demos}</td><td className="n">{r.leads}</td><td className="n">{r.salesWon}</td>
              <td className="n">{pct(r.conversion)}</td><td className="n">{money(r.won)}</td><td className="n"><b>{times(r.roi)}</b></td>
              <td className="n">{r.costPerSale == null ? "—" : money(r.costPerSale)}</td><td className="n">{money(r.pipeline)}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={12}>No events with costs or leads yet.</td></tr>}
        </tbody>
      </table></div>
      <p className="note">ROI = revenue from won sales ÷ total cost (1.0× = broke even). Revenue uses the actual sale amount on each won lead, or its estimated value if no sale amount is entered yet. Open pipeline is shown but not counted as return. Select an event to see its costs.</p>
    </>
  );
}

function ByCountry({ d, evs, year }: { d: Dataset; evs: Conference[]; year: string }) {
  const L = impactByCountry(evs, d);
  const best = L.find((o) => o.roi != null && o.salesWon > 0);
  const mx = Math.max(0.1, ...L.map((o) => o.roi ?? 0));
  const mxs = Math.max(1, ...L.map((o) => o.scans));
  const today = todayIn();
  const months = roiMonths(evs, today);
  const frames = months.map((m) => ({ month: m, rows: roiAsOf(evs, d, m) }));
  const start = Math.max(0, months.reduce((i, m, j) => (m <= today ? j : i), 0));
  return (
    <>
      <h1>Which country converts{year ? ` in ${year}` : ""}</h1>
      <p className="sub">Countries ranked by return on what we spent there, with every event combined. A busy booth isn’t the goal: compare booth traffic with sales won to see where interest turns into orders.</p>
      {best && (
        <div className="note" style={{ borderLeft: "4px solid var(--green)", borderRadius: "0 8px 8px 0", color: "var(--ink)" }}>
          <b>{best.country}</b> gave the best return{year ? ` in ${year}` : ""}: {money(best.won)} won on {money(best.cost)} spent ({times(best.roi)}), with {pct(best.conversion)} of leads becoming sales.
        </div>
      )}
      <h2>Booth traffic vs. return</h2>
      <p className="sub" style={{ marginBottom: 8 }}>Grey: booth visitors. Green: return on spend. A long grey bar over a short green one is a busy booth that didn’t sell.</p>
      {L.map((o) => (
        <div key={o.country} className="hbar">
          <span>{o.country}</span>
          <div>
            <div className="t" style={{ width: `${(o.scans / mxs) * 100}%`, background: "var(--grey)" }} />
            <div className="t" style={{ width: `${((o.roi ?? 0) / mx) * 100}%`, background: "var(--green)", marginTop: 2 }} />
          </div>
          <span className="n">{o.scans} visitors · {times(o.roi)}</span>
        </div>
      ))}
      {!L.length && <p className="note">No costs or leads recorded yet.</p>}
      <div className="scroll" style={{ marginTop: 16 }}><table>
        <thead><tr><th>Country</th><th className="n">Events</th><th className="n">Total cost</th><th className="n">Visitors</th><th className="n">Leads</th><th className="n">Sales won</th><th className="n">Lead → sale</th><th className="n">Visitor → sale</th><th className="n">Revenue won</th><th className="n">ROI</th><th className="n">Cost per sale</th><th className="n">Open pipeline</th></tr></thead>
        <tbody>{L.map((o) => (
          <tr key={o.country}><td><b>{o.country}</b></td><td className="n">{o.events}</td><td className="n">{money(o.cost)}</td><td className="n">{o.scans || "—"}</td><td className="n">{o.leads}</td><td className="n">{o.salesWon}</td>
            <td className="n">{pct(o.conversion)}</td><td className="n">{pct(o.visitorConversion, 1)}</td><td className="n">{money(o.won)}</td><td className="n"><b>{times(o.roi)}</b></td>
            <td className="n">{o.costPerSale == null ? "—" : money(o.costPerSale)}</td><td className="n">{money(o.pipeline)}</td></tr>
        ))}</tbody>
      </table></div>
      <p className="note">Sales count against the event where the lead was met, even when the deal closes the following year, so review a year again early in the next. A country comes from the event’s city unless one is set on the event. Every figure is sample data until real costs and sales are entered.</p>
      <h2>ROI by country on the map</h2>
      <p className="sub" style={{ marginBottom: 8 }}>Each circle is a country: its size is what we’d spent there, its colour is the return. Drag the slider to see ROI at any month end, counting costs of events that had started and sales that had closed by then.</p>
      <RoiMap frames={frames} start={start} />
    </>
  );
}

function Costs({ d, evs, cid }: { d: Dataset; evs: Conference[]; cid?: string }) {
  const today = todayIn();
  const c = evs.find((x) => x.id === cid) ?? evs.find((x) => x.end >= today) ?? evs[0];
  if (!c) return <><h1>Event costs</h1><p className="note">No events yet.</p></>;
  const L = expensesFor(c, d.expenses);
  const tot = costOf(c, d.expenses);
  const byCat = EXPENSE_CATEGORIES.map((k) => [k, L.filter((x) => x.category === k)] as const).filter(([, l]) => l.length);
  const tone = { Paid: "ok", Booked: "blue", Estimate: "amber" } as const;
  return (
    <>
      <div className="row"><h1>Event costs</h1><span className="sp" /><AddButton k="expenses" label="Cost line" defaults={{ conferenceId: c.id, category: "Flights", status: "Estimate", people: 1, units: 1 }} /></div>
      <p className="sub">Everything an event costs: registration and booth, flights, hotels, meals, cabs, shipping, printing and anything else. These totals feed the ROI on the other views.</p>
      <Suspense><QueryPicker value={c.id} options={evs.map((x) => ({ id: x.id, label: `${x.short} · ${fmtDate(x.start)}` }))} /></Suspense>
      <div className="kpis">
        <Kpi n={money(tot)} l={`total cost · ${c.short}`} />
        {COST_GROUPS.map(([g, cats]) => <Kpi key={g} n={money(groupSum(c, d.expenses, cats))} l={g} />)}
      </div>
      {!L.length && <p className="note warn">No itemised costs for this event yet{tot ? `, so totals use the ${money(tot)} entered on the event record` : ""}. Once an event has any itemised line, only the itemised lines count.</p>}
      {byCat.map(([k, l]) => (
        <section key={k}>
          <h2>{k} <span style={{ fontWeight: 500, color: "var(--mut)", fontSize: 16 }}>{money(l.reduce((s, x) => s + x.amount, 0))}</span></h2>
          <div className="scroll"><table>
            <thead><tr><th>Description</th><th className="n">People</th><th className="n">Units</th><th className="n">Unit cost</th><th className="n">Total</th><th>Status</th><th /></tr></thead>
            <tbody>{l.map((x) => (
              <tr key={x.id}><td>{x.description || "—"}</td><td className="n">{x.people ?? "—"}</td><td className="n">{x.units ?? "—"}</td><td className="n">{x.unitCost ? money(x.unitCost) : "—"}</td><td className="n"><b>{money(x.amount)}</b></td><td><span className={`pill ${tone[x.status]}`}>{x.status}</span></td><td><EditButton k="expenses" id={x.id} /></td></tr>
            ))}</tbody>
          </table></div>
        </section>
      ))}
      <h2>Trip budget calculator</h2>
      <TripCalculator eventDays={Math.max(1, Math.round((Date.parse(c.end) - Date.parse(c.start)) / 864e5) + 1)} event={c.short} />
      <h2>All events</h2>
      <div className="scroll"><table>
        <thead><tr><th>Event</th>{COST_GROUPS.map(([g]) => <th key={g} className="n">{g}</th>)}<th className="n">Total</th><th className="n">Lines still estimates</th></tr></thead>
        <tbody>{evs.map((x) => {
          const l = expensesFor(x, d.expenses);
          return (
            <tr key={x.id}>
              <td><Link href={`/impact?view=costs&c=${x.id}`}><b>{x.short}</b></Link> <span className="tag">{countryOf(x)}</span></td>
              {COST_GROUPS.map(([g, cats]) => <td key={g} className="n">{l.length ? money(groupSum(x, d.expenses, cats)) : "—"}</td>)}
              <td className="n"><b>{money(costOf(x, d.expenses))}</b></td>
              <td className="n">{l.filter((e) => e.status === "Estimate").length || "—"}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
    </>
  );
}
