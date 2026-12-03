"use client";
import { AddButton, EditButton, useData } from "../data-provider";
import { ScanCardButton } from "../scan-card";
import { todayIn } from "@/lib/domain/dates";
import { fmtDate } from "@/lib/domain/format";
import { Pill } from "../ui";


export function NetworkView() {
  const { d } = useData();
  const today = todayIn();
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  return (
    <>
      <div className="row"><h1>Network</h1><span className="sp" /><ScanCardButton /><AddButton k="contacts" label="Contact" defaults={{ strength: "New" }} /></div>
      <p className="sub">Distributors, clinicians, researchers and funders met at events. Professional contacts only.</p>
      <div className="scroll"><table>
        <thead><tr><th>Contact</th><th>Organization</th><th>Category</th><th>Region</th><th>Met at</th><th>Strength</th><th>Next</th><th>Goal</th><th /></tr></thead>
        <tbody>
          {d.contacts.map((n) => (
            <tr key={n.id}>
              <td>{n.name}{n.role && n.role !== n.name ? <><br /><small style={{ color: "var(--mut)" }}>{n.role}</small></> : null}</td>
              <td>{n.org ?? "—"}</td><td>{n.category ?? "—"}</td><td>{n.region ?? "—"}</td><td>{cname(n.conferenceId)}</td>
              <td><Pill s={n.strength} /></td>
              <td className={n.next && n.next < today ? "late" : ""}>{fmtDate(n.next)}</td>
              <td>{n.goal ?? "—"}</td><td><EditButton k="contacts" id={n.id} /></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}
