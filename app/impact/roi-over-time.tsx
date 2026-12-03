"use client";
import { useState } from "react";
import type { CountryAsOf } from "@/lib/domain/impact";
import { money, monthYear, times } from "@/lib/domain/format";

const colour = (o: CountryAsOf) => (!o.salesWon ? "var(--grey)" : (o.roi ?? 0) < 1 ? "var(--red)" : (o.roi ?? 0) < 2 ? "#ffb400" : "var(--green)");

export function RoiOverTime({ frames, start }: { frames: { month: string; rows: CountryAsOf[] }[]; start: number }) {
  const [i, setI] = useState(Math.min(start, frames.length - 1));
  const f = frames[i];
  if (!f) return null;
  const mc = Math.max(1, ...frames.flatMap((x) => x.rows.map((o) => o.cost)));
  const rows = [...f.rows].sort((a, b) => b.cost - a.cost);
  return (
    <div className="card">
      <label style={{ display: "grid", gap: 4, fontSize: 14 }}>
        <span>As of <b>{monthYear(f.month)}</b></span>
        <input type="range" min={0} max={frames.length - 1} value={i} onChange={(e) => setI(+e.target.value)} aria-label="Month" />
      </label>
      <div className="list" style={{ marginTop: 10 }}>
        {rows.map((o) => (
          <div key={o.country} className="hbar" title={`${o.country}: ${money(o.won)} won on ${money(o.cost)} spent · ${o.salesWon} sale(s)`}>
            <span>{o.country}</span>
            <div><div className="t" style={{ width: `${(o.cost / mc) * 100}%`, background: colour(o) }} /></div>
            <span className="n">{money(o.cost)} · {times(o.roi)}</span>
          </div>
        ))}
        {!rows.length && <p className="note">No spending recorded by this date.</p>}
      </div>
      <p className="note" style={{ marginBottom: 0 }}>Bar length is what we’d spent there by this date; colour is the return.</p>
    </div>
  );
}
