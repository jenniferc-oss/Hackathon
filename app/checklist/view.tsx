"use client";
import Link from "next/link";
import { AddButton, EditButton, useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { tasksByPerson } from "@/lib/domain/tasks";
import { fmtDate } from "@/lib/domain/format";
import { TaskToggle } from "../task-toggle";
import { QueryPicker } from "../event-picker";
import { asDept, DEPT_COOKIE } from "@/lib/domain/departments";
import { DEPARTMENTS } from "@/lib/domain/types";


export function ChecklistView({ sp, cookieDept }: { sp: { dept?: string }; cookieDept: string }) {
  const { d } = useData();
  const today = todayIn();
  // Defaults to the department chosen in the menu; "all" shows every team.
  const q = sp.dept;
  const dept = q === "all" ? "" : asDept(q) || (q ? "" : asDept(cookieDept));
  const rows = tasksByPerson(d.tasks.filter((t) => !dept || t.category === dept), d.settings.team, today, 30);
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  const write = true;
  return (
    <>
      <div className="row"><h1>Checklist</h1><span className="sp" /><AddButton k="tasks" label="Task" defaults={{ category: dept || "Admin", done: false }} /></div>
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
                    <span className="sp" />
                    <EditButton k="tasks" id={t.id} />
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
