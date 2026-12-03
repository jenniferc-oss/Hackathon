"use client";
import Link from "next/link";
import { AddButton, EditButton, useData } from "../../data-provider";
import { PromoToggle } from "../../promo-toggle";
import { todayIn } from "@/lib/domain/dates";
import { impact } from "@/lib/domain/impact";
import { boothKit, confRegion, destinationChecklist, deviceAllowed, isInternational } from "@/lib/domain/logistics";
import { promoSchedule, tMinus, taskTemplateFor } from "@/lib/domain/schedule";
import { fmtDate, fmtDateYear, money, tLabel } from "@/lib/domain/format";
import { Kpi, Pill } from "../../ui";
import { CountryTag } from "../../flag";
import { confCountry } from "@/lib/domain/countries";
import { TaskToggle } from "../../task-toggle";


export function ConferencePageView({ id }: { id: string }) {
  const { d, ready, save, openForm } = useData();
  const c = d.conferences.find((x) => x.id === id);
  if (!c) return ready ? <><h1>Event not found</h1><p><Link href="/conferences">← Conferences</Link></p></> : null;
  const today = todayIn();
  const tasks = d.tasks.filter((t) => t.conferenceId === c.id).sort((a, b) => ((a.due ?? "") < (b.due ?? "") ? -1 : 1));
  const devHere = d.devices.filter((x) => x.bookedForId === c.id);
  const sent = new Set(d.promoSends.filter((p) => p.conferenceId === c.id && p.sent).map((p) => p.offset));
  const promo = promoSchedule(c, sent, today);
  const im = impact(c, d);
  const checklist = destinationChecklist(c, d.clearances, devHere.map((x) => x.name), d.settings);
  const kit = boothKit(c, d.settings);
  const write = true;
  const stateTone = { sent: "ok", late: "late", soon: "amber", later: "grey" } as const;

  return (
    <>
      <p><Link href="/conferences">← Conferences</Link></p>
      <div className="row" style={{ alignItems: "center" }}>
        <h1>{c.short}</h1>
        <span className="sp" />
        <CountryTag code={confCountry(c)} />
        <button type="button" className="btn sm" onClick={() => openForm("conferences", c.id)}>Edit event</button>
      </div>
      <p className="sub">
        {c.name} · {fmtDateYear(c.start)} to {fmtDateYear(c.end)} · {c.city}{c.venue ? `, ${c.venue}` : ""} · {confRegion(c)}
        {isInternational(c) ? " · international" : ""} {c.booth ? `· booth ${c.booth}` : ""} <Pill s={c.status} />
      </p>
      <div className="kpis">
        <Kpi n={<Link href={`/impact?view=costs&c=${c.id}`} style={{ color: "inherit" }}>{money(im.cost)}</Link>} l="Total cost" />
        <Kpi n={im.leads} l="Leads" />
        <Kpi n={im.salesWon} l={`Sales won · ${money(im.won)}`} />
        <Kpi n={im.roi == null ? "—" : `${im.roi.toFixed(1)}×`} l="Return on spend" />
        <Kpi n={im.demos} l="Demos booked" />
      </div>

      <div className="row"><h2>Tasks</h2><span className="sp" /><AddButton k="tasks" label="Task" defaults={{ conferenceId: c.id, category: "Admin", done: false }} /></div>
      {tasks.length ? (
        <div className="scroll">
          <table>
            <thead><tr><th>Done</th><th>Task</th><th>Due</th><th>T-minus</th><th>Owner</th><th>Team</th><th /></tr></thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id}>
                  <td><TaskToggle id={t.id} done={t.done} enabled={write} label={t.title} /></td>
                  <td style={t.done ? { textDecoration: "line-through", color: "var(--mut)" } : undefined}>{t.title}</td>
                  <td className={!t.done && t.due && t.due < today ? "late" : ""}>{fmtDate(t.due)}</td>
                  <td><span className="tag">{tLabel(tMinus(t, c))}</span></td>
                  <td>{t.owner || "—"}</td>
                  <td>{t.category}</td>
                  <td><EditButton k="tasks" id={t.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <p className="note">
            No tasks yet. The standard template for this event would be:{" "}
            <button type="button" className="btn pri sm" onClick={() => taskTemplateFor(c).forEach((t, i) => save("tasks", { id: `tasks-${c.id}-${i}-${Date.now().toString(36)}`, title: t.title, conferenceId: c.id, due: t.due, category: t.category, done: false }))}>+ Add the standard checklist</button>
          </p>
          <ul>{taskTemplateFor(c).map((t) => <li key={t.title}>{fmtDate(t.due)} <span className="tag">{tLabel(t.offset)}</span> {t.title} ({t.category})</li>)}</ul>
        </>
      )}

      <div className="grid2">
        <section>
          <h2>Promo schedule</h2>
          <p className="note">Click a date to mark that send done.</p>
          <div className="list">
            {promo.map((p) => (
              <div key={p.offset} className="row" style={{ fontSize: 15 }}>
                <PromoToggle conferenceId={c.id} offset={p.offset} sent={p.sent} className={`pill ${stateTone[p.state]}`} title={p.sent ? "Mark not sent" : "Mark sent"}>{p.sent ? "✓ Sent" : p.state === "late" ? "Late" : fmtDate(p.date)}</PromoToggle>
                <span>{p.label}</span>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2>Equipment</h2>
          <p className="note">THEO goes to US events only; TRO never to US events. Region: {confRegion(c)}.</p>
          <div className="list">
            {d.devices.filter((x) => x.type !== "Booth").map((x) => {
              const rule = deviceAllowed(x, c);
              const elsewhere = x.bookedForId && x.bookedForId !== c.id ? d.conferences.find((o) => o.id === x.bookedForId) : undefined;
              const here = x.bookedForId === c.id;
              return (
                <div key={x.id} className="row" style={{ opacity: !here && (!rule.ok || elsewhere) ? 0.5 : 1, fontSize: 15 }}>
                  <strong>{x.name}</strong>
                  <span style={{ color: "var(--mut)" }}>{x.condition ?? ""} · {x.place ?? ""}</span>
                  <span className="sp" />
                  <span className={`pill ${here ? "ok" : !rule.ok ? "grey" : elsewhere ? "grey" : "blue"}`}>
                    {here ? "Booked here" : !rule.ok ? rule.reason : elsewhere ? `Booked for ${elsewhere.short}` : "Available"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <h2>Destination checklist</h2>
      <p className="note">Rules carried over from the prototype. Confirm carnet, customs and dangerous-goods details with the forwarder and RA.</p>
      <div className="list">
        {checklist.map((x) => (
          <div key={x.title} className={`alert ${x.warn ? "late" : ""}`}>
            <span className="d">{fmtDate(x.due)}</span>
            <span><strong>{x.title}</strong><br /><small style={{ color: "var(--mut)" }}>{x.note}</small></span>
            <span />
          </div>
        ))}
      </div>

      <h2>Standard booth kit</h2>
      <div className="grid2">
        <table>
          <thead><tr><th>Ship</th><th className="n">Qty</th><th>By</th></tr></thead>
          <tbody>{kit.ship.map((k) => <tr key={k.item}><td>{k.item}</td><td className="n">{k.qty}</td><td>{fmtDate(k.date)}</td></tr>)}</tbody>
        </table>
        <table>
          <thead><tr><th>Print</th><th className="n">Qty</th><th className="n">Est.</th></tr></thead>
          <tbody>{kit.print.map((k) => <tr key={k.item}><td>{k.item}</td><td className="n">{k.qty}</td><td className="n">{money(k.cost)}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="note">Print costs are the prototype’s placeholder estimates. Order by {fmtDate(kit.print[0]?.date)}.</p>
      <p><Link href={`/claims?c=${c.id}`}>Claims pack for this event →</Link> · <Link href={`/demos?c=${c.id}`}>Demo bookings →</Link></p>
    </>
  );
}
