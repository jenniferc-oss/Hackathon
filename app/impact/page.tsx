import Link from "next/link";
import { getDataset } from "@/lib/data";
import { impact } from "@/lib/domain/impact";
import { money } from "@/lib/domain/format";

export const dynamic = "force-dynamic";

export default async function Impact() {
  const d = await getDataset();
  const rows = d.conferences.map((c) => impact(c, d.leads, d.bookings, d.contacts)).filter((r) => r.cost || r.leads);
  const byId = new Map(d.conferences.map((c) => [c.id, c]));
  return (
    <>
      <h1>Impact</h1>
      <p className="sub">Cost against leads and revenue per event. Weighted return = (won + 25% of open pipeline) ÷ cost; the 25% is the prototype’s assumption, not a forecast.</p>
      <div className="scroll"><table>
        <thead><tr><th>Event</th><th className="n">Cost</th><th className="n">Leads</th><th className="n">Cost / lead</th><th className="n">Won</th><th className="n">Pipeline</th><th className="n">Demos</th><th className="n">Contacts</th><th className="n">Weighted return</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.conferenceId}>
            <td><Link href={`/conferences/${r.conferenceId}`}>{byId.get(r.conferenceId)?.short}</Link></td>
            <td className="n">{money(r.cost)}</td><td className="n">{r.leads}</td><td className="n">{r.costPerLead == null ? "—" : money(r.costPerLead)}</td>
            <td className="n">{money(r.won)}</td><td className="n">{money(r.pipeline)}</td><td className="n">{r.demos}</td><td className="n">{r.contacts}</td>
            <td className="n">{r.weightedReturn == null ? "—" : `${r.weightedReturn.toFixed(2)}×`}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="note">All figures are synthetic sample data until the base holds real costs and leads.</p>
    </>
  );
}
