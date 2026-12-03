"use client";
import Link from "next/link";
import { AddButton, useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { isLive, KIND_LABEL, kindOf } from "@/lib/domain/events";
import { fmtDate } from "@/lib/domain/format";
import type { EventKind } from "@/lib/domain/types";
import { EventSeg } from "../events-ui";
import { Pill } from "../ui";


const KPI: [EventKind, string, string, string][] = [
  ["Conference", "var(--blue)", "upcoming conferences", "/conferences"],
  ["Roadshow", "var(--green)", "upcoming roadshows", "/roadshows"],
  ["Opportunity", "var(--amber)", "upcoming other opportunities", "/opportunities"],
];

export function EventsView() {
  const { d } = useData();
  const today = todayIn();
  const up = d.conferences.filter((c) => isLive(c, today));
  return (
    <>
      <EventSeg on="/events" />
      <h1>Marketing opportunities</h1>
      <p className="sub">Every place we put Trexo in front of people: conferences, roadshows at partner clinics, and other opportunities such as ball games, community events and media. Pick a type above, or work from the combined list below.</p>
      <div className="kpis">
        {KPI.map(([k, col, l, href]) => (
          <Link key={k} href={href} className="kpi" style={{ borderTopColor: col, textDecoration: "none", color: "var(--ink)" }}>
            <div className="n">{up.filter((c) => kindOf(c) === k).length}</div>
            <div className="l">{l}</div>
          </Link>
        ))}
        <div className="kpi">
          <div className="n">{d.bookings.filter((b) => b.status !== "Cancelled" && up.some((c) => c.id === b.conferenceId)).length}</div>
          <div className="l">demos booked across all</div>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        <AddButton k="conferences" label="Conference" defaults={{ kind: "Conference", status: "Considering" }} primary={false} />
        <AddButton k="conferences" label="Roadshow" defaults={{ kind: "Roadshow", status: "Planned" }} primary={false} />
        <AddButton k="conferences" label="Other opportunity" defaults={{ kind: "Opportunity", status: "Considering", consentStatus: "Not started" }} primary={false} />
      </div>
      <h2>Coming up</h2>
      <div className="scroll">
        <table>
          <thead><tr><th>When</th><th>Name</th><th>Type</th><th>Where</th><th>Status</th><th className="n">Open tasks</th></tr></thead>
          <tbody>
            {up.length === 0 && <tr><td colSpan={6}>Nothing coming up yet.</td></tr>}
            {up.map((c) => (
              <tr key={c.id}>
                <td style={{ whiteSpace: "nowrap" }}>{fmtDate(c.start)}{c.end && c.end !== c.start ? `–${fmtDate(c.end)}` : ""}</td>
                <td><Link href={`/conferences/${c.id}`}><b>{c.short}</b></Link></td>
                <td><span className="tag">{KIND_LABEL[kindOf(c)]}</span></td>
                <td>{c.city}</td>
                <td><Pill s={c.status} /></td>
                <td className="n">{d.tasks.filter((t) => t.conferenceId === c.id && !t.done).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
