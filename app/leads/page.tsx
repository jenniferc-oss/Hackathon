import { getDataset } from "@/lib/data";
import { todayIn } from "@/lib/domain/dates";
import { LEAD_STAGES } from "@/lib/domain/types";
import { fmtDate, money } from "@/lib/domain/format";

export const dynamic = "force-dynamic";

export default async function Leads() {
  const d = await getDataset();
  const today = todayIn();
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  return (
    <>
      <h1>Leads</h1>
      <p className="sub">By stage. Families appear as reference codes only; contact details and eligibility stay in the CRM and the HIPAA-enabled form. Lead notes are not loaded into this app.</p>
      <div className="board">
        {LEAD_STAGES.map((s) => {
          const ls = d.leads.filter((l) => l.stage === s);
          return (
            <section key={s} className="col">
              <h3>{s} <span>{money(ls.reduce((a, l) => a + (l.value ?? 0), 0))}</span></h3>
              {ls.map((l) => (
                <div key={l.id} className="lead">
                  <strong>{l.name}</strong>
                  {l.type} · {cname(l.conferenceId)}<br />
                  {money(l.value)} · {l.owner ?? "—"}
                  {l.next && <><br /><span className={l.next < today ? "late" : ""}>Next: {fmtDate(l.next)}</span></>}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
