import { getDataset } from "@/lib/data";
import { orderProgress } from "@/lib/domain/schedule";

export const dynamic = "force-dynamic";

export default async function Orders() {
  const d = await getDataset();
  return (
    <>
      <h1>Order readiness</h1>
      <p className="sub">What each lead still needs before it can order, by buyer path. Progress is matched by step name.</p>
      <div className="list">
        {d.orders.map((o) => {
          const lead = d.leads.find((l) => l.id === o.leadId);
          const p = orderProgress(o.path, o.completed);
          return (
            <section key={o.id} className="card">
              <div className="row">
                <strong>{lead?.name ?? "Unlinked lead"}</strong>
                <span style={{ color: "var(--mut)" }}>{o.path} · {o.owner ?? "—"}</span>
                <span className="sp" />
                <span>{p.done} of {p.total}</span>
              </div>
              <div className="bar" style={{ margin: "8px 0" }}><i style={{ width: `${p.total ? (100 * p.done) / p.total : 0}%` }} /></div>
              <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14 }}>
                {p.steps.map((s) => <li key={s.name} style={s.done ? { color: "var(--mut)", textDecoration: "line-through" } : s.name === p.next ? { fontWeight: 700 } : undefined}>{s.name}</li>)}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
