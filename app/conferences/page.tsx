import Link from "next/link";
import { getDataset } from "@/lib/data";
import { conferenceCost } from "@/lib/domain/impact";
import { confRegion } from "@/lib/domain/logistics";
import { fmtDateYear, money } from "@/lib/domain/format";
import { Pill } from "../ui";

export const dynamic = "force-dynamic";

export default async function Conferences() {
  const d = await getDataset();
  return (
    <>
      <h1>Conferences</h1>
      <p className="sub">All events in the base, by start date. Regions are inferred from the city when the record doesn’t set one.</p>
      <div className="scroll">
        <table>
          <thead>
            <tr><th>Event</th><th>Dates</th><th>City</th><th>Region</th><th>Status</th><th className="n">Cost</th></tr>
          </thead>
          <tbody>
            {d.conferences.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/conferences/${c.id}`}>{c.short}</Link><br /><small style={{ color: "var(--mut)" }}>{c.name}</small></td>
                <td>{fmtDateYear(c.start)}</td>
                <td>{c.city}{c.venue ? ` · ${c.venue}` : ""}</td>
                <td>{confRegion(c)}</td>
                <td><Pill s={c.status} /></td>
                <td className="n">{conferenceCost(c) ? money(conferenceCost(c)) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
