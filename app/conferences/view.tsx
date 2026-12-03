"use client";
import Link from "next/link";
import { AddButton, EditButton, useData } from "../data-provider";
import { costOf, countryOf } from "@/lib/domain/costs";
import { confRegion } from "@/lib/domain/logistics";
import { fmtDateYear, money } from "@/lib/domain/format";
import { Pill } from "../ui";
import { Flag } from "../flag";
import { EventSeg } from "../events-ui";
import { CountryChips } from "../country-chips";
import { confCountry, countryName } from "@/lib/domain/countries";


export function ConferencesView({ sp }: { sp: { country?: string } }) {
  const { d } = useData();
  const { country = "" } = sp;
  const list = country ? d.conferences.filter((c) => countryName(confCountry(c)).toLowerCase() === country.toLowerCase()) : d.conferences;
  return (
    <>
      <EventSeg on="/conferences" />
      <div className="row"><h1>Conferences</h1><span className="sp" /><AddButton k="conferences" label="Conference" defaults={{ kind: "Conference", status: "Considering" }} /></div>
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
            <tr><th>Event</th><th>Dates</th><th>City</th><th>Country · region</th><th>Status</th><th className="n">Cost</th><th /></tr>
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
                <td><EditButton k="conferences" id={c.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
