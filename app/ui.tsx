// Small presentational helpers shared by server pages.
import Link from "next/link";
import { fmtDate } from "@/lib/domain/format";
import type { Alert } from "@/lib/domain/alerts";

const TONE: Record<string, string> = {
  Booked: "ok", Delivered: "ok", Won: "ok", Completed: "ok", Posted: "ok", "Cleared / approved": "ok", Registered: "ok", "RA approved": "ok", Strong: "ok", "Likely eligible": "ok",
  Planned: "blue", Ordered: "blue", "In transit": "blue", Contacted: "blue", Scheduled: "blue", Approved: "blue", Warm: "blue", "Checked in": "blue",
  Considering: "amber", Proposal: "amber", Packed: "amber", "In design": "amber", Drafted: "amber", "To confirm": "amber", "In progress": "amber", "Clinician review": "amber", "Demo done": "amber", "Sample (not approved)": "amber",
  Done: "grey", Lost: "grey", Cancelled: "grey", Returned: "grey", Withdrawn: "grey", "Not marketed": "grey", Idea: "grey",
  "No-show": "late",
};

export function Pill({ s }: { s?: string }) {
  if (!s) return <>—</>;
  return <span className={`pill ${TONE[s] ?? ""}`}>{s}</span>;
}

export function AlertRow({ a }: { a: Alert }) {
  return (
    <div className={`alert ${a.late ? "late" : ""}`}>
      <span className="d">{a.late ? "Overdue" : fmtDate(a.date)}</span>
      <span>
        {a.text}
        {a.owner ? ` · ${a.owner}` : ""}
      </span>
      <Link href={a.href} className="btn sm">
        Open
      </Link>
    </div>
  );
}

export function Kpi({ n, l, c }: { n: React.ReactNode; l: string; c?: string }) {
  return (
    <div className="kpi" style={c ? { borderTopColor: c } : undefined}>
      <div className="n">{n}</div>
      <div className="l">{l}</div>
    </div>
  );
}
