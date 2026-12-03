"use client";
import { AddButton, EditButton, useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { fmtDate } from "@/lib/domain/format";
import { Pill } from "../ui";


export function SocialView() {
  const { d } = useData();
  const today = todayIn();
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  const posts = [...d.social].sort((a, b) => ((a.date ?? "") < (b.date ?? "") ? -1 : 1));
  return (
    <>
      <div className="row"><h1>Social</h1><span className="sp" /><AddButton k="social" label="Post" defaults={{ status: "Idea", platform: "LinkedIn" }} /></div>
      <p className="sub">Planned and posted social content per event. No therapeutic or outcome claims; no child shown without a signed, stored consent. Promotional copy goes through the advertising review in the QMS.</p>
      <div className="scroll"><table>
        <thead><tr><th>Date</th><th>Platform</th><th>Post</th><th>Event</th><th>Owner</th><th>Status</th><th className="n">Impr.</th><th className="n">Eng.</th><th className="n">Clicks</th><th /></tr></thead>
        <tbody>{posts.map((p) => {
          const late = p.date && p.date < today && p.status !== "Posted";
          return <tr key={p.id}><td className={late ? "late" : ""}>{fmtDate(p.date)}</td><td>{p.platform ?? "—"}</td><td>{p.title}</td><td>{cname(p.conferenceId)}</td><td>{p.owner ?? "—"}</td><td><Pill s={p.status} /></td><td className="n">{p.impressions ?? "—"}</td><td className="n">{p.engagements ?? "—"}</td><td className="n">{p.clicks ?? "—"}</td><td><EditButton k="social" id={p.id} /></td></tr>;
        })}</tbody>
      </table></div>
    </>
  );
}
