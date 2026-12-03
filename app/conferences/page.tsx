import Link from "next/link";
import { getDataset } from "@/lib/data";
import { costOf, countryOf } from "@/lib/domain/costs";
import { confRegion } from "@/lib/domain/logistics";
import { fmtDateYear, money } from "@/lib/domain/format";
import { Pill } from "../ui";
import { Flag } from "../flag";
import { EventSeg } from "../events-ui";
import { CountryChips } from "../country-chips";
import { confCountry, countryName } from "@/lib/domain/countries";

export const dynamic = "force-dynamic";

export default async function Conferences({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  const d = await getDataset();
  const { country = "" } = await searchParams;
  const list = country ? d.conferences.filter((c) => countryName(confCountry(c)).toLowerCase() === country.toLowerCase()) : d.conferences;
  return (
    <>
      <EventSeg on="/conferences" />
      <h1>Conferences</h1>
      <p className="sub">All events in the base, by start date. Regions are inferred from the city when the record doesn’t set one.</p>
      <CountryChips events={d.conferences} active={country} style={{ marginBottom: 12 }} />
      {country && (
        <p className="note">
          Showing {list.length} {list.length === 1 ? "event" : "events"} in {country}. <Link href="/conferences">Show all</Link>
        </p>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr><th>Event</th><th>Dates</th><th>City</th><th>Country · region</th><th>Status</th><th className="n">Cost</th></tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td><span className="ctry"><Flag code={confCountry(c)} h={16} /><Link href={`/conferences/${c.id}`}>{c.short}</Link></span><br /><small style={{ color: "var(--mut)" }}>{c.name}</small></td>
                <td>{fmtDateYear(c.start)}</td>
                <td>{c.city}{c.venue ? ` · ${c.venue}` : ""}</td>
                <td>{countryOf(c)}<br /><small style={{ color: "var(--mut)" }}>{confRegion(c)}</small></td>
                <td><Pill s={c.status} /></td>
                <td className="n">{costOf(c, d.expenses) ? <Link href={`/impact?view=costs&c=${c.id}`}>{money(costOf(c, d.expenses))}</Link> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
