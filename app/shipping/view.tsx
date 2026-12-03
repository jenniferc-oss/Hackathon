"use client";
import { Suspense } from "react";
import Link from "next/link";
import { AddButton, EditButton, useData } from "../data-provider";
import { QueryPicker } from "../event-picker";
import { addDays, todayIn } from "@/lib/domain/dates";
import { fmtDate, money } from "@/lib/domain/format";
import { boothKit, confRegion, destinationChecklist, deviceClashes } from "@/lib/domain/logistics";
import { Pill } from "../ui";

const byDate = <T,>(get: (x: T) => string | undefined) => (a: T, b: T) => ((get(a) ?? "") < (get(b) ?? "") ? -1 : 1);

export function ShippingView({ sp }: { sp: { c?: string } }) {
  const { d, ready, save } = useData();
  const today = todayIn();
  const f = sp.c && d.conferences.some((c) => c.id === sp.c) ? sp.c : "";
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  const dname = (id?: string) => d.devices.find((x) => x.id === id)?.name;
  // Red when the date has passed and the item has not moved; amber when it is within 7 days.
  const tone = (date: string | undefined, done: boolean) => (done || !date ? "" : date < today ? "late" : date <= addDays(today, 7) ? "amber" : "");

  const ships = d.shipments.filter((s) => !f || s.conferenceId === f).sort(byDate((s) => s.shipBy));
  const prints = d.printOrders.filter((p) => !f || p.conferenceId === f).sort(byDate((p) => p.orderBy));
  const printTotal = prints.reduce((n, p) => n + (Number(p.cost) || 0), 0);
  const upcoming = d.conferences.filter((c) => c.status !== "Done" && c.end >= today && (!f || c.id === f)).sort(byDate((c) => c.start));
  const clashes = deviceClashes(d.devices, d.shipments, d.conferences);

  const addKit = () => {
    const c = d.conferences.find((x) => x.id === f);
    if (!c) return;
    const kit = boothKit(c, d.settings);
    for (const k of kit.ship) save("shipments", { item: k.item, qty: k.qty, direction: k.direction ?? "Outbound", shipBy: k.date, status: "Not started", conferenceId: c.id });
    for (const k of kit.print) save("printOrders", { item: k.item, qty: k.qty, orderBy: k.date, cost: k.cost, status: "To design", conferenceId: c.id });
  };

  return (
    <>
      <h1>Shipping & printing</h1>
      <p className="sub">Ship-by dates count back {d.settings.transitDomestic} days for North American shows and {d.settings.transitInternational} days for international ones (change in Setup). Print orders are due 45 days out so artwork, proofing and delivery fit.</p>
      <div className="row" style={{ alignItems: "end", flexWrap: "wrap", gap: 8 }}>
        <Suspense><QueryPicker label="Conference" value={f} options={[{ id: "", label: "All conferences" }, ...d.conferences.map((c) => ({ id: c.id, label: c.short }))]} /></Suspense>
        <span className="sp" />
        {f ? <button type="button" className="btn sm" style={{ marginBottom: 12 }} onClick={addKit}>+ Standard booth kit</button> : null}
        <span style={{ marginBottom: 12 }}><AddButton k="shipments" label="Shipment" defaults={{ direction: "Outbound", status: "Not started", qty: 1, ...(f ? { conferenceId: f } : {}) }} /></span>
        <span style={{ marginBottom: 12 }}><AddButton k="printOrders" label="Print item" defaults={{ status: "To design", qty: 1, ...(f ? { conferenceId: f } : {}) }} /></span>
      </div>

      <h2>Shipments</h2>
      <div className="scroll"><table>
        <thead><tr><th>Item</th><th>Conference</th><th>Device</th><th>Dir.</th><th>Ship by</th><th>Carrier / tracking</th><th>Status</th><th /></tr></thead>
        <tbody>{ships.length ? ships.map((s) => (
          <tr key={s.id}>
            <td>{s.item}{(s.qty ?? 1) > 1 ? ` ×${s.qty}` : ""}</td>
            <td>{cname(s.conferenceId)}</td>
            <td>{dname(s.deviceId) ?? "—"}</td>
            <td>{s.direction}</td>
            <td className={tone(s.shipBy, ["In transit", "Delivered", "Returned"].includes(s.status))} style={{ whiteSpace: "nowrap" }}>{fmtDate(s.shipBy)}</td>
            <td>{s.carrier || "—"}{s.tracking ? ` · ${s.tracking}` : ""}</td>
            <td><Pill s={s.status} /></td>
            <td><EditButton k="shipments" id={s.id} /></td>
          </tr>
        )) : <tr><td colSpan={8}>No shipments yet. Pick a conference and add the standard booth kit.</td></tr>}</tbody>
      </table></div>

      <h2>Destination checklist</h2>
      <p className="note">Built from each conference’s region, its clearance rows and the transit days in Setup. Prototype rules: confirm carnet and dangerous-goods details with your freight forwarder and RA.</p>
      {clashes.length ? (
        <div className="list" style={{ marginBottom: 10 }}>
          {clashes.map((x) => (
            <div key={`${x.device}-${x.a}-${x.b}`} className="alert late"><span className="d">Clash</span><span>{x.device} is assigned to {x.a} and {x.b}, which overlap</span><Link href="/devices" className="btn sm">Open</Link></div>
          ))}
        </div>
      ) : null}
      {upcoming.length ? upcoming.map((c) => {
        const devs = d.devices.filter((x) => x.bookedForId === c.id).map((x) => x.name);
        return (
          <div key={c.id} className="card" style={{ marginBottom: 10 }}>
            <div className="row" style={{ flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <Link href={`/conferences/${c.id}`}><b>{c.short}</b></Link>
              <span className="tag">{confRegion(c)}</span>
              <span style={{ color: "var(--mut)", fontSize: 14 }}>{fmtDate(c.start)} · {c.city}</span>
              <span className="sp" />
              <span style={{ fontSize: 14 }}>{devs.length ? devs.join(", ") : <span className="late">no device assigned</span>}</span>
            </div>
            <div className="list" style={{ marginTop: 8 }}>
              {destinationChecklist(c, d.clearances, devs, d.settings).map((x) => (
                <div key={x.title} className={`alert ${x.warn ? "late" : ""}`}><span className="d">{fmtDate(x.due)}</span><span>{x.title}<br /><small style={{ color: "var(--mut)" }}>{x.note}</small></span><span /></div>
              ))}
            </div>
          </div>
        );
      }) : ready ? <p className="note">No upcoming conferences.</p> : null}

      <h2>Print orders</h2>
      <div className="scroll"><table>
        <thead><tr><th>Item</th><th>Conference</th><th className="n">Qty</th><th>Order by</th><th>Vendor</th><th className="n">Cost</th><th>Status</th><th /></tr></thead>
        <tbody>{prints.length ? prints.map((p) => (
          <tr key={p.id}>
            <td>{p.item}</td>
            <td>{cname(p.conferenceId)}</td>
            <td className="n">{p.qty ?? "—"}</td>
            <td className={tone(p.orderBy, ["Ordered", "Delivered"].includes(p.status))} style={{ whiteSpace: "nowrap" }}>{fmtDate(p.orderBy)}</td>
            <td>{p.vendor ?? "—"}</td>
            <td className="n">{money(p.cost)}</td>
            <td><Pill s={p.status} /></td>
            <td><EditButton k="printOrders" id={p.id} /></td>
          </tr>
        )) : <tr><td colSpan={8}>No print items yet.</td></tr>}</tbody>
        {prints.length ? <tfoot><tr><td colSpan={5}><b>Total</b></td><td className="n"><b>{money(printTotal)}</b></td><td colSpan={2} /></tr></tfoot> : null}
      </table></div>
      <p className="note">Print costs in the sample kit are placeholders. Print items can be priced and ordered through VistaPrint, and a person approves each order.</p>
    </>
  );
}
