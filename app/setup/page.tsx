import { dataSource, getDataset, writesEnabled } from "@/lib/data";

export const dynamic = "force-dynamic";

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

export default async function Setup() {
  const d = await getDataset();
  const s = d.settings;
  const src = dataSource();
  const rows: [string, string][] = [
    ["Team members", s.team.join(", ")],
    ["Demo stations", String(s.stations)],
    ["Slot length", `${s.slotMinutes} minutes`],
    ["Demo day", `${s.dayStart} to ${s.dayEnd}`],
    ["Transit days, North America", String(s.transitDomestic)],
    ["Transit days, international", String(s.transitInternational)],
    ["Home base", `${s.home.name} (${s.home.lat}, ${s.home.lon})`],
    ["Home regulatory region", s.homeRegion],
  ];
  return (
    <>
      <h1>Setup</h1>
      <p className="sub">
        Data source: <b>{src === "airtable" ? (writesEnabled() ? "Airtable, writes on" : "Airtable, read only") : "synthetic sample data"}</b>. Settings are read-only here; they come from the code defaults until the base has a settings table.
      </p>
      <div className="scroll">
        <table>
          <tbody>{rows.map(([k, v]) => <tr key={k}><th style={{ width: "40%" }}>{k}</th><td>{v}</td></tr>)}</tbody>
        </table>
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
