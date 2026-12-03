import { getDataset } from "@/lib/data";
import { todayIn } from "@/lib/domain/dates";
import { assembleClaimsPack } from "@/lib/domain/claims";
import { confRegion } from "@/lib/domain/logistics";
import { REGIONS } from "@/lib/domain/types";
import { fmtDate, fmtDateYear } from "@/lib/domain/format";
import { EventPicker } from "../event-picker";
import { Pill } from "../ui";

export const dynamic = "force-dynamic";

export default async function Claims({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c: cid } = await searchParams;
  const d = await getDataset();
  const today = todayIn();
  const upcoming = d.conferences.filter((c) => c.end >= today && c.status !== "Done");
  const c = d.conferences.find((x) => x.id === cid) ?? upcoming[0];
  const pack = c ? assembleClaimsPack(c, d.clearances, d.claims, d.literature, today) : null;
  const lit = new Map(d.literature.map((l) => [l.id, l]));
  return (
    <>
      <h1>Claims & clearances</h1>
      <p className="note warn">
        Controlled content. Regulatory Affairs owns these rows and edits them in the base; this app only displays and assembles them and never writes claim wording.
        Promotional output still goes through the advertising review in the QMS.
      </p>

      {c && pack && (
        <section>
          <h2>Claims pack</h2>
          <EventPicker value={c.id} options={upcoming.map((x) => ({ id: x.id, label: `${x.short} · ${confRegion(x)}` }))} />
          <p>{c.short} · {fmtDateYear(c.start)} · {pack.region} · {pack.claims.length} claims, {pack.unapproved} not RA approved.</p>
          {pack.unapproved > 0 && <p className="note warn">This pack contains claims that are not RA approved. Do not use it externally.</p>}
          <pre className="pack">{pack.text}</pre>
        </section>
      )}

      <h2>Clearance register</h2>
      <div className="scroll"><table>
        <thead><tr><th>Jurisdiction</th><th>Product</th><th>Status</th><th>Signage</th><th>Reference</th><th>Last confirmed</th></tr></thead>
        <tbody>{REGIONS.flatMap((r) => d.clearances.filter((x) => x.region === r)).map((x) => (
          <tr key={x.id}><td>{x.region}</td><td>{x.product}</td><td><Pill s={x.status} /></td><td>{x.signage ?? "—"}</td><td>{x.reference ?? "—"}</td><td>{x.lastConfirmed ? fmtDate(x.lastConfirmed) : <span className="amber">Not confirmed</span>}</td></tr>
        ))}</tbody>
      </table></div>

      <h2>Claims matrix</h2>
      <div className="scroll"><table>
        <thead><tr><th>Jurisdiction</th><th>Product</th><th>Claim</th><th>Literature</th><th>Status</th></tr></thead>
        <tbody>{d.claims.map((x) => (
          <tr key={x.id}><td>{x.jurisdiction}</td><td>{x.product}</td><td>{x.claim}{x.disclaimer ? <><br /><small style={{ color: "var(--mut)" }}>{x.disclaimer}</small></> : null}</td>
            <td>{x.literatureIds.map((id) => lit.get(id)).filter(Boolean).map((l) => `${l!.title}${l!.docNo ? ` (${l!.docNo})` : ""}`).join("; ") || "—"}</td><td><Pill s={x.status} /></td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
