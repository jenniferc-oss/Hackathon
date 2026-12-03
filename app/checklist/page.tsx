import Link from "next/link";
import { getDataset, writesEnabled } from "@/lib/data";
import { todayIn } from "@/lib/domain/dates";
import { tasksByPerson } from "@/lib/domain/tasks";
import { fmtDate } from "@/lib/domain/format";
import { TaskToggle } from "../task-toggle";
import { QueryPicker } from "../event-picker";
import { cookies } from "next/headers";
import { asDept, DEPT_COOKIE } from "@/lib/domain/departments";
import { DEPARTMENTS } from "@/lib/domain/types";

export const dynamic = "force-dynamic";

export default async function Checklist({ searchParams }: { searchParams: Promise<{ dept?: string }> }) {
  const d = await getDataset();
  const today = todayIn();
  // Defaults to the department chosen in the menu; "all" shows every team.
  const q = (await searchParams).dept;
  const dept = q === "all" ? "" : asDept(q) || (q ? "" : asDept(decodeURIComponent((await cookies()).get(DEPT_COOKIE)?.value ?? "")));
  const rows = tasksByPerson(d.tasks.filter((t) => !dept || t.category === dept), d.settings.team, today, 30);
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  const write = writesEnabled();
  return (
    <>
      <h1>Checklist</h1>
      <p className="sub">Open tasks due in the next 30 days, overdue first, grouped by owner.</p>
      <QueryPicker param="dept" label="Department" value={dept || "all"} options={[{ id: "all", label: "All departments" }, ...DEPARTMENTS.map((x) => ({ id: x, label: x }))]} />
      <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}>
        {rows.map((r) => (
          <section key={r.person} className="card">
            <h3>{r.person} <span style={{ color: "var(--mut)", fontWeight: 500 }}>· {r.tasks.length}</span></h3>
            {r.tasks.length === 0 ? <p className="note">Nothing due.</p> : (
              <div className="list">
                {r.tasks.map((t) => (
                  <div key={t.id} className="row" style={{ fontSize: 14, alignItems: "start", flexWrap: "nowrap" }}>
                    <TaskToggle id={t.id} done={t.done} enabled={write} label={t.title} />
                    <span>
                      <span className={t.overdue ? "late" : ""} style={{ fontWeight: 700 }}>{t.overdue ? "Overdue" : fmtDate(t.due)}</span>{" "}
                      {t.title} · <Link href={`/conferences/${t.conferenceId}`}>{cname(t.conferenceId)}</Link>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
