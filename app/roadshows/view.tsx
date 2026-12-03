"use client";
import { AddButton, useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { splitByKind } from "@/lib/domain/events";
import { EventCard, EventSeg } from "../events-ui";
import { Kpi } from "../ui";


export function RoadshowsView() {
  const { d } = useData();
  const today = todayIn();
  const { list, upcoming, past } = splitByKind(d.conferences, "Roadshow", today);
  const host = (c: (typeof list)[number]) => (
    <div style={{ fontSize: 14, marginTop: 4 }}>
      Host: <b>{c.host || "—"}</b>{c.hostContact ? ` · ${c.hostContact}` : ""}{c.attendees ? ` · ${c.attendees} expected` : ""}
    </div>
  );
  return (
    <>
      <EventSeg on="/roadshows" />
      <div className="row"><h1>Clinic roadshows</h1><span className="sp" /><AddButton k="conferences" label="Roadshow" defaults={{ kind: "Roadshow", status: "Planned" }} /></div>
      <p className="sub">Demo days we run at a partner clinic: the clinic hosts and invites its families and therapists, and we bring the device. Each roadshow uses the same tools as a conference: tasks, shipping, equipment, demo slots, leads and impact.</p>
      <div className="kpis">
        <Kpi n={upcoming.length} l="upcoming roadshows" c="var(--blue)" />
        <Kpi n={`${upcoming.filter((c) => c.status === "Booked").length} / ${upcoming.length}`} l="confirmed with the host clinic" c="var(--green)" />
        <Kpi n={d.bookings.filter((b) => upcoming.some((c) => c.id === b.conferenceId) && b.status !== "Cancelled").length} l="demos booked" c="var(--amber)" />
        <Kpi n={d.leads.filter((l) => list.some((c) => c.id === l.conferenceId)).length} l="leads from roadshows" />
      </div>
      <h2>Upcoming</h2>
      <div className="list">{upcoming.length ? upcoming.map((c) => <EventCard key={c.id} c={c} d={d} today={today}>{host(c)}</EventCard>) : <p className="note">No upcoming roadshows.</p>}</div>
      {past.length > 0 && (<><h2>Past</h2><div className="list">{past.map((c) => <EventCard key={c.id} c={c} d={d} today={today}>{host(c)}</EventCard>)}</div></>)}
      <p className="note">Families who come to a roadshow are booked by reference code only, the same as at conferences. The host clinic keeps their names and contact details.</p>
    </>
  );
}
