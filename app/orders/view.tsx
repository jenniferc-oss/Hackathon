"use client";
import { AddButton, EditButton, useData } from "../data-provider";
import { orderProgress } from "@/lib/domain/schedule";


export function OrdersView() {
  const { d, save } = useData();
  return (
    <>
      <div className="row"><h1>Order readiness</h1><span className="sp" /><AddButton k="orders" label="Order" defaults={{ path: "Clinic / hospital" }} /></div>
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
                <EditButton k="orders" id={o.id} />
              </div>
              <div className="bar" style={{ margin: "8px 0" }}><i style={{ width: `${p.total ? (100 * p.done) / p.total : 0}%` }} /></div>
              <div style={{ display: "grid", gap: 2, fontSize: 14 }}>
                {p.steps.map((s) => (
                  <label key={s.name} style={{ display: "flex", gap: 8, alignItems: "center", color: s.done ? "var(--mut)" : "var(--ink)", fontWeight: s.name === p.next ? 700 : 400 }}>
                    <input type="checkbox" style={{ width: 18, minHeight: 18 }} checked={s.done} onChange={(e) => save("orders", { ...o, completed: e.target.checked ? [...o.completed, s.name] : o.completed.filter((x) => x !== s.name) })} />
                    <span style={s.done ? { textDecoration: "line-through" } : undefined}>{s.name}</span>
                  </label>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
