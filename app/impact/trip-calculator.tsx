"use client";
import { useState } from "react";
import { tripBudget, type TripInput } from "@/lib/domain/costs";
import { money } from "@/lib/domain/format";

const FIELDS: [keyof TripInput, string, number?][] = [
  ["people", "People travelling"], ["nights", "Hotel nights"], ["days", "Days on site"],
  ["flight", "Flight per person (CAD)"], ["hotel", "Hotel per room per night"], ["rooms", "Rooms per person (1 = own room)", 0.5],
  ["meals", "Meals per person per day"], ["cab", "Cabs per day (team total)"], ["transfers", "Airport transfers (total)"],
];

export function TripCalculator({ eventDays, event }: { eventDays: number; event: string }) {
  const [t, setT] = useState<TripInput>({ people: 3, nights: eventDays + 1, days: eventDays, flight: 0, hotel: 0, rooms: 1, meals: 0, cab: 0, transfers: 0 });
  const lines = tripBudget(t);
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return (
    <div className="card">
      <p className="note" style={{ marginTop: 0 }}>Estimates the travel lines for {event}. This version doesn’t save expenses yet: copy the lines into the expense record once costs are stored.</p>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))" }}>
        {FIELDS.map(([k, label, step]) => (
          <label key={k} style={{ display: "grid", gap: 4, fontSize: 14, color: "var(--mut)" }}>
            {label}
            <input type="number" min={0} step={step ?? 1} value={t[k] || ""} placeholder="0" onChange={(e) => setT({ ...t, [k]: +e.target.value || 0 })}
              style={{ font: "inherit", padding: "6px 10px", minHeight: 40, border: "1px solid var(--line)", borderRadius: 8, background: "var(--bg)", color: "var(--ink)" }} />
          </label>
        ))}
      </div>
      {lines.length ? (
        <table style={{ marginTop: 12 }}>
          <thead><tr><th>Category</th><th>Line</th><th className="n">Total</th></tr></thead>
          <tbody>
            {lines.map((l, i) => <tr key={i}><td>{l.category}</td><td>{l.description}</td><td className="n">{money(l.amount)}</td></tr>)}
            <tr><td colSpan={2}><b>Travel estimate</b></td><td className="n"><b>{money(total)}</b></td></tr>
          </tbody>
        </table>
      ) : <p className="note">Enter at least one cost.</p>}
    </div>
  );
}
