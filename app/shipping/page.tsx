import { getDataset } from "@/lib/data";
import { todayIn } from "@/lib/domain/dates";
import { fmtDate, money } from "@/lib/domain/format";
import { Pill } from "../ui";

export const dynamic = "force-dynamic";

export default async function Shipping() {
  const d = await getDataset();
  const today = todayIn();
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  const dname = (id?: string) => d.devices.find((x) => x.id === id)?.name;
  return (
    <>
      <h1>Shipping & print</h1>
      <p className="sub">Booth-kit shipments and print orders. Dates in red have passed without the item moving.</p>
      <h2>Shipments</h2>
      <div className="scroll"><table>
        <thead><tr><th>Item</th><th>Event</th><th>Direction</th><th className="n">Qty</th><th>Ship by</th><th>Carrier</th><th>Status</th></tr></thead>
        <tbody>{d.shipments.map((s) => {
          const late = s.shipBy && s.shipBy < today && (s.status === "Not started" || s.status === "Packed");
          return <tr key={s.id}><td>{s.item}{dname(s.deviceId) ? <><br /><small style={{ color: "var(--mut)" }}>{dname(s.deviceId)}</small></> : null}</td><td>{cname(s.conferenceId)}</td><td>{s.direction}</td><td className="n">{s.qty ?? "—"}</td><td className={late ? "late" : ""}>{fmtDate(s.shipBy)}</td><td>{s.carrier || "—"}{s.tracking ? ` · ${s.tracking}` : ""}</td><td><Pill s={s.status} /></td></tr>;
        })}</tbody>
      </table></div>
      <h2>Print orders</h2>
      <div className="scroll"><table>
        <thead><tr><th>Item</th><th>Event</th><th className="n">Qty</th><th>Vendor</th><th>Order by</th><th className="n">Cost</th><th>Status</th></tr></thead>
        <tbody>{d.printOrders.map((p) => {
          const late = p.orderBy && p.orderBy < today && (p.status === "To design" || p.status === "In design");
          return <tr key={p.id}><td>{p.item}</td><td>{cname(p.conferenceId)}</td><td className="n">{p.qty ?? "—"}</td><td>{p.vendor ?? "—"}</td><td className={late ? "late" : ""}>{fmtDate(p.orderBy)}</td><td className="n">{money(p.cost)}</td><td><Pill s={p.status} /></td></tr>;
        })}</tbody>
      </table></div>
    </>
  );
}
