import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDataset, writesEnabled } from "@/lib/data";
import { alerts } from "@/lib/domain/alerts";
import { daysBetween, todayIn } from "@/lib/domain/dates";
import { asDept, DEPT_COOKIE, DEPTS, deptKpis, TABS } from "@/lib/domain/departments";
import { fmtDate } from "@/lib/domain/format";
import { AlertRow, Kpi } from "../ui";
import { QueryPicker } from "../event-picker";
import { TaskToggle } from "../task-toggle";

export const dynamic = "force-dynamic";

/** A department's home: its KPIs, what needs attention, its open tasks and its tabs (ported from the prototype). */
export default async function DeptHome({ searchParams }: { searchParams: Promise<{ me?: string }> }) {
  const dept = asDept(decodeURIComponent((await cookies()).get(DEPT_COOKIE)?.value ?? ""));
  if (!dept) redirect("/");
  const { me = "" } = await searchParams;
  const d = await getDataset();
  const today = todayIn();
  const dp = DEPTS[dept];
  const next = d.conferences.filter((c) => c.status !== "Done" && c.end >= today)[0];
  const due = alerts(d, today).filter((a) => a.dept === dept && (!me || a.owner === me));
  const tasks = d.tasks
    .filter((t) => t.category === dept && !t.done && (!me || t.owner === me))
    .sort((a, b) => ((a.due ?? "9") < (b.due ?? "9") ? -1 : 1));
  const cname = (id?: string) => d.conferences.find((c) => c.id === id)?.short ?? "—";
  const write = writesEnabled();
  return (
    <>
      <div className="row" style={{ alignItems: "end" }}>
        <h1>{dept} focus</h1>
        <span className="sp" />
        <QueryPicker param="me" label="Show" value={me} options={[{ id: "", label: `Whole ${dept.toLowerCase()} team` }, ...d.settings.team.map((x) => ({ id: x, label: x }))]} />
      </div>
      <p className="sub">
        {dp.blurb}{" "}
        {next && <>Next conference: <b>{next.short}</b>, {daysBetween(today, next.start)} days away. </>}
        Everyone works from the same shared data. Clear the department in the menu to see the whole project.
      </p>
      <div className="kpis">
        {deptKpis(dept, d, today).map(([n, l, c]) => <Kpi key={l} n={n} l={l} c={c} />)}
      </div>
      <div className="grid2">
        <section>
          <h2>Needs attention{me ? ` · ${me}` : ""}</h2>
          <div className="list">{due.length ? due.slice(0, 10).map((a, i) => <AlertRow key={i} a={a} />) : <p className="note">Nothing due for {me || dept} in the next 7 days.</p>}</div>
        </section>
        <section>
          <h2>Open {dept.toLowerCase()} tasks</h2>
          {tasks.length === 0 ? <p className="note">No open tasks.</p> : (
            <div className="list">
              {tasks.slice(0, 12).map((t) => (
                <div key={t.id} className="row" style={{ borderBottom: "1px solid var(--line)", padding: "6px 0", flexWrap: "nowrap", alignItems: "start" }}>
                  <TaskToggle id={t.id} done={t.done} enabled={write} label={t.title} />
                  <span style={{ flex: 1 }}>
                    {t.title}
                    <br />
                    <small style={{ color: "var(--mut)" }}>{cname(t.conferenceId)}{t.owner ? ` · ${t.owner}` : ""}</small>
                  </span>
                  <span className={t.due && t.due < today ? "late" : ""} style={{ whiteSpace: "nowrap", fontSize: 14 }}>{fmtDate(t.due)}</span>
                </div>
              ))}
            </div>
          )}
          {tasks.length > 12 && <p><Link href="/checklist">See all {tasks.length} tasks</Link></p>}
        </section>
      </div>
      <h2>Your tabs</h2>
      <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
        {dp.tabs.map((k) => (
          <Link key={k} href={k} className="card" style={{ textDecoration: "none", color: "var(--ink)" }}>
            <b>{TABS[k][0]}</b>
            <div style={{ fontSize: 14, color: "var(--mut)" }}>{TABS[k][1]}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
