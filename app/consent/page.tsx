import { getDataset } from "@/lib/data";
import { todayIn } from "@/lib/domain/dates";
import { consentFolder, consentGaps } from "@/lib/domain/events";
import { fmtDate } from "@/lib/domain/format";
import { QueryPicker } from "../event-picker";
import { Kpi } from "../ui";

export const dynamic = "force-dynamic";

export default async function Consent({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const d = await getDataset();
  const today = todayIn();
  const { c: f = "" } = await searchParams;
  const list = d.consents.filter((r) => !f || r.conferenceId === f).sort((a, b) => ((a.signed ?? "") < (b.signed ?? "") ? 1 : -1));
  const gaps = consentGaps(d.social, d.consents, today);
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  const example = list[0] ? consentFolder(list[0], d.conferences) : "2027-apta-csm/M-0142";
  return (
    <>
      <h1>Consent &amp; media</h1>
      <p className="sub">Media consent from conferences, roadshows and other opportunities, logged by reference code. See which posts use which consent, and keep video folders named the same way everywhere.</p>
      <p className="note warn">
        <b>Names, signed forms and videos don’t go in this app.</b> This workspace isn’t approved for patient-identifiable information, so the child’s name, the signed form and the footage live in your approved storage (the system Quality/Regulatory signed off for patient media). Here you log only a reference code, age band, who signed and what the consent covers. Under 18, a parent or legal guardian signs; 18 and over, the participant signs.
      </p>
      <div className="kpis">
        <Kpi n={`${list.filter((r) => r.signed).length} / ${list.length}`} l="consents signed" c="var(--green)" />
        <Kpi n={list.filter((r) => r.stored).length} l="originals stored in approved system" c="var(--blue)" />
        <Kpi n={list.reduce((s, r) => s + r.clips, 0)} l="clips / photos logged" c="var(--amber)" />
        <Kpi n={gaps.length} l="posts waiting on consent" c="var(--red)" />
      </div>
      <QueryPicker label="Event" value={f} options={[{ id: "", label: "All events" }, ...d.conferences.filter((c) => d.consents.some((r) => r.conferenceId === c.id)).map((c) => ({ id: c.id, label: c.short }))]} />
      <div className="scroll">
        <table>
          <thead><tr><th>Ref</th><th>Event</th><th>Age band</th><th>Signed by</th><th>Signed</th><th>Covers</th><th>Stored</th><th className="n">Clips</th><th>Folder</th><th className="n">Posts</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={10}>No consent records yet.</td></tr>}
            {list.map((r) => (
              <tr key={r.id}>
                <td><b>{r.ref}</b></td>
                <td>{cname(r.conferenceId)}</td>
                <td>{r.ageBand ?? "—"}</td>
                <td>{r.signer ?? "—"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {r.signed ? fmtDate(r.signed) : <span className="late">Not signed</span>}
                  {r.expires && <><br /><small className={r.expires < today ? "late" : ""} style={{ color: r.expires < today ? undefined : "var(--mut)" }}>exp. {fmtDate(r.expires)}</small></>}
                </td>
                <td>{r.scope ?? "—"}</td>
                <td><span className={`pill ${r.stored ? "ok" : "late"}`}>{r.stored ? "Yes" : "No"}</span></td>
                <td className="n">{r.clips}</td>
                <td><code style={{ fontSize: 13 }}>{consentFolder(r, d.conferences)}</code></td>
                <td className="n">{d.social.filter((x) => x.consentRef === r.ref).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Folder naming</h2>
      <p>Name each folder in your approved storage <b>year-event / reference code</b>, for example <code>{example}</code>. The key that links each reference code to the family stays inside the approved system, never here.</p>
      {gaps.length > 0 && (
        <>
          <h2>Posts waiting on consent</h2>
          <div className="list">
            {gaps.map((x) => (
              <div key={x.id} className="alert late">
                <span className="d">{fmtDate(x.date)}</span>
                <span>{x.platform} · {x.title}: consent {x.consentRef} isn’t signed, stored and in date</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
