"use client";
import { AddButton, useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { splitByKind } from "@/lib/domain/events";
import type { Conference } from "@/lib/domain/types";
import { EventCard, EventSeg } from "../events-ui";
import { Kpi } from "../ui";


const CONSENT_TONE: Record<string, string> = { Signed: "ok", Requested: "blue", Declined: "grey" };

function Extra({ c }: { c: Conference }) {
  return (
    <>
      <div className="row" style={{ gap: 8, marginTop: 4, fontSize: 14 }}>
        <span className="pill blue">{c.oppType ?? "Event"}</span>
        {c.partner && <span>{c.partner}</span>}
        <span>Family ref: <b>{c.familyRef || "—"}</b></span>
        <span className={`pill ${CONSENT_TONE[c.consentStatus ?? ""] ?? "amber"}`}>Consent: {c.consentStatus ?? "Not started"}</span>
        {c.reach ? <span>~{c.reach.toLocaleString("en-CA")} reach</span> : null}
      </div>
      {c.mediaPlan && <div style={{ fontSize: 14, color: "var(--mut)" }}>{c.mediaPlan}</div>}
    </>
  );
}

export function OpportunitiesView() {
  const { d } = useData();
  const today = todayIn();
  const { upcoming, past } = splitByKind(d.conferences, "Opportunity", today);
  return (
    <>
      <EventSeg on="/opportunities" />
      <div className="row"><h1>Other marketing opportunities</h1><span className="sp" /><AddButton k="conferences" label="Opportunity" defaults={{ kind: "Opportunity", status: "Considering", oppType: "Sports event", consentStatus: "Not started" }} /></div>
      <p className="sub">Moments outside conferences where people can see a child using Trexo, such as a ball game, a community walk, a fundraiser or a TV segment. Each one gets a checklist covering the partner, the family, consent, the device and the content.</p>
      <div className="kpis">
        <Kpi n={upcoming.length} l="upcoming opportunities" c="var(--blue)" />
        <Kpi n={`${upcoming.filter((c) => c.consentStatus === "Signed").length} / ${upcoming.length}`} l="with signed guardian consent" c="var(--green)" />
        <Kpi n={upcoming.reduce((s, c) => s + (c.reach ?? 0), 0).toLocaleString("en-CA")} l="estimated reach" c="var(--amber)" />
        <Kpi n={d.tasks.filter((t) => !t.done && upcoming.some((c) => c.id === t.conferenceId)).length} l="open tasks" />
      </div>
      <p className="note warn">
        <b>Before any child appears:</b> guardian media consent is signed through the approved process (store only its status here, never the form or the child’s name) · the child wears long pants, no shorts in the Trexo · no therapeutic or strength-training claims in any caption or press line · in U.S. content, state “cerebral palsy, age 12+” whenever other indications-for-use information is shown.
      </p>
      <h2>Upcoming</h2>
      <div className="list">{upcoming.length ? upcoming.map((c) => <EventCard key={c.id} c={c} d={d} today={today}><Extra c={c} /></EventCard>) : <p className="note">No upcoming opportunities.</p>}</div>
      {past.length > 0 && (<><h2>Past</h2><div className="list">{past.map((c) => <EventCard key={c.id} c={c} d={d} today={today}><Extra c={c} /></EventCard>)}</div></>)}
    </>
  );
}
