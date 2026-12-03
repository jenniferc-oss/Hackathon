"use client";
import { useState } from "react";
import { phiFlag } from "@/lib/domain/forms";
import { useData } from "../data-provider";


const PLAN: [string, string, string][] = [
  ["Conferences & map", "Event list and world map", "Airtable base (live) or a conference feed"],
  ["Promo timing", "Send schedule from start date", "HubSpot/Mailchimp sequences triggered by dates"],
  ["Demo booking", "Slot grid, reference codes only", "Calendly or Google Calendar booking linked to Jotform"],
  ["Eligibility screener", "Built-in triage aid", "Jotform HIPAA-enabled form, webhook posts result + ref"],
  ["Shipping & printing", "Kit templates, ship-by dates", "Carrier API (FedEx/UPS via Shippo) + print vendor"],
  ["Social media", "Post calendar and results", "Buffer or Hootsuite scheduling; LinkedIn/Meta APIs for results"],
  ["Notifications", "Computed alerts", "Slack/email reminders on a schedule"],
  ["Sales & CRM", "Stage board", "HubSpot or Salesforce; Airtable for the hackathon"],
  ["Impact", "Cost vs. leads vs. revenue", "CRM attribution by campaign = conference"],
];

export function SetupView() {
  const { d, source, writes, edits, saveSettings, reset } = useData();
  const s = d.settings;
  const [msg, setMsg] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const n = (k: string, dflt: number) => { const v = Number(f.get(k)); return Number.isFinite(v) && String(f.get(k)) !== "" ? v : dflt; };
    const team = String(f.get("team") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    const homeName = String(f.get("home") ?? "").trim();
    for (const t of [...team, homeName]) {
      const why = phiFlag(t);
      if (why) return setMsg(`That looks like ${why}. Settings hold team names and places only.`);
    }
    const err = await saveSettings({
      team: team.length ? team : s.team,
      stations: Math.min(4, Math.max(1, n("stations", s.stations))),
      slotMinutes: Math.max(15, n("slot", s.slotMinutes)),
      dayStart: String(f.get("dayStart") || s.dayStart),
      dayEnd: String(f.get("dayEnd") || s.dayEnd),
      transitDomestic: n("dom", s.transitDomestic),
      transitInternational: n("intl", s.transitInternational),
      home: { name: homeName || s.home.name, lat: n("homeLat", s.home.lat), lon: n("homeLon", s.home.lon) },
    });
    setMsg(err ? `Not saved to Airtable: ${err}` : source === "airtable" && writes ? "Settings saved to Airtable for the whole team." : "Settings saved in this browser.");
  };
  return (
    <>
      <h1>Setup</h1>
      <p className="sub">
        Data source: <b>{source === "airtable" ? (writes ? "Airtable, two-way sync" : "Airtable, read only") : "synthetic sample data"}</b>. {source === "airtable" && writes ? "Everything you add or change here is saved to the Airtable base, and changes made in Airtable show here within about 20 seconds. If the same record is changed in both places, the most recent edit wins. Team settings are saved there too." : "Anything you add or change here is saved in this browser only, on top of that data, and nobody else sees it."}
      </p>
      <form className="card fgrid" onSubmit={submit} key={JSON.stringify(s)}>
        <label>Team members (comma-separated)<input name="team" defaultValue={s.team.join(", ")} /></label>
        <label>Demo stations<input name="stations" type="number" min={1} max={4} defaultValue={s.stations} /></label>
        <label>Slot length (minutes)<input name="slot" type="number" min={15} step={15} defaultValue={s.slotMinutes} /></label>
        <label>Demo day start<input name="dayStart" type="time" defaultValue={s.dayStart} /></label>
        <label>Demo day end<input name="dayEnd" type="time" defaultValue={s.dayEnd} /></label>
        <label>Transit days, North America<input name="dom" type="number" defaultValue={s.transitDomestic} /></label>
        <label>Transit days, international<input name="intl" type="number" defaultValue={s.transitInternational} /></label>
        <label>Home base name<input name="home" defaultValue={s.home.name} /></label>
        <label>Home latitude<input name="homeLat" type="number" step="any" defaultValue={s.home.lat} /></label>
        <label>Home longitude<input name="homeLon" type="number" step="any" defaultValue={s.home.lon} /></label>
        <div style={{ alignSelf: "end" }}><button className="pri">Save settings</button></div>
        {msg && <p className="note" role="status" style={{ gridColumn: "1/-1", margin: 0 }}>{msg}</p>}
      </form>
      <h2>Your edits</h2>
      <div className="editbar">
        <span>{edits ? `${edits} change${edits === 1 ? "" : "s"} saved in this browser.` : "No changes yet."}</span>
        <button type="button" disabled={!edits} onClick={() => { if (confirm("Throw away every change saved in this browser and go back to the original data?")) { reset(); setMsg(""); } }}>Reset to original data</button>
        <button type="button" onClick={() => navigator.clipboard?.writeText(JSON.stringify(d, null, 2)).then(() => setMsg("Data copied as JSON."))}>Copy data as JSON</button>
      </div>
      <h2>Build plan: from prototype to production</h2>
      <div className="scroll">
        <table>
          <thead><tr><th>Module</th><th>In the app now</th><th>Production integration</th></tr></thead>
          <tbody>{PLAN.map((r) => <tr key={r[0]}>{r.map((x, i) => <td key={i}>{x}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="note warn">
        <b>Compliance:</b> this app is built to hold no patient-identifiable data and no walking or gait data. Anything that collects a child’s name, contact details or health information must live in a system covered by a BAA (US) or meeting PHIPA/PIPEDA (Canada), approved by your quality/regulatory team.
      </p>
    </>
  );
}
