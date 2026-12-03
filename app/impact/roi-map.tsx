"use client";
// ROI by country on a world map, ported from the prototype: circle size = spend, colour = return.
import { useEffect, useMemo, useRef, useState } from "react";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";
import type { CountryAsOf } from "@/lib/domain/impact";
import { money, monthYear, times } from "@/lib/domain/format";

const LAND = feature(land110 as unknown as Topology<{ land: GeometryCollection }>, (land110 as unknown as Topology<{ land: GeometryCollection }>).objects.land);
const GRATICULE = geoGraticule10();
const LEGEND: [string, string][] = [["#e6261f", "under 1×"], ["#ffb400", "1–2×"], ["#00a05a", "2× +"], ["#9aa1aa", "no sales yet"]];
const colour = (o: CountryAsOf) => (!o.salesWon ? "#9aa1aa" : (o.roi ?? 0) < 1 ? "#e6261f" : (o.roi ?? 0) < 2 ? "#ffb400" : "#00a05a");

export function RoiMap({ frames, start }: { frames: { month: string; rows: CountryAsOf[] }[]; start: number }) {
  const [i, setI] = useState(Math.min(start, frames.length - 1));
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 420 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(280, e.contentRect.width), h: Math.max(300, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const f = frames[i];
  const { w: W, h: H } = size;

  // Fit the projection to every country that appears in ANY frame, so the view doesn't jump while sliding.
  const projection = useMemo(() => {
    const pts = frames.flatMap((x) => x.rows).filter((o) => o.lat != null && o.lon != null).map((o) => [o.lon!, o.lat!] as [number, number]);
    const use = pts.length ? pts : ([[-125, 18], [32, 60]] as [number, number][]);
    const xs = use.map((p) => p[0]), ys = use.map((p) => p[1]);
    const x0 = Math.min(...xs) - 14, x1 = Math.max(...xs) + 14, y0 = Math.min(...ys) - 9, y1 = Math.max(...ys) + 9;
    return geoNaturalEarth1().fitExtent([[30, 40], [W - 30, H - 24]], { type: "MultiPoint", coordinates: [[x0, y0], [x1, y1], [x0, y1], [x1, y0]] });
  }, [frames, W, H]);
  const path = geoPath(projection);
  const rows = (f?.rows ?? []).filter((o) => o.lat != null && o.lon != null).sort((a, b) => b.cost - a.cost);
  const mc = Math.max(1, ...frames.flatMap((x) => x.rows.map((o) => o.cost)));
  const small = W < 520;

  if (!f) return null;
  return (
    <>
      <div className="row" style={{ marginBottom: 8, gap: 14 }}>
        <label style={{ flex: 1, minWidth: 220, display: "grid", gap: 4, fontSize: 14 }}>
          <span>As of <b>{monthYear(f.month)}</b></span>
          <input type="range" min={0} max={frames.length - 1} value={i} onChange={(e) => setI(+e.target.value)} aria-label="Show ROI as of this month" />
        </label>
        <span style={{ fontSize: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
          {LEGEND.map(([c, l]) => (
            <span key={l}><i style={{ display: "inline-block", width: 11, height: 11, borderRadius: "50%", background: c, verticalAlign: -1, marginRight: 4 }} />{l}</span>
          ))}
        </span>
      </div>
      <div ref={box} className="roimap">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Map of return on spend by country as of ${monthYear(f.month)}`}>
          <rect width={W} height={H} className="sea" />
          <path d={path(GRATICULE) ?? undefined} fill="none" stroke="currentColor" opacity={0.08} />
          <path d={path(LAND) ?? undefined} className="land" />
          {rows.map((o) => {
            const p = projection([o.lon!, o.lat!]);
            if (!p) return null;
            const r = small ? 8 + 16 * Math.sqrt(o.cost / mc) : 10 + 24 * Math.sqrt(o.cost / mc);
            return (
              <g key={o.country}>
                <title>{`${o.country}: ${money(o.won)} won on ${money(o.cost)} spent · ${o.salesWon} sale${o.salesWon === 1 ? "" : "s"}`}</title>
                <circle cx={p[0]} cy={p[1]} r={r} fill={colour(o)} fillOpacity={0.78} stroke="#fff" strokeWidth={2} />
                <text x={p[0]} y={p[1] - r - 7} textAnchor="middle" fontSize={13} fontWeight={800} fill="currentColor" className="halo" strokeWidth={4}>
                  {o.country} · {o.salesWon ? times(o.roi) : "no sales"}
                </text>
                <text x={p[0]} y={p[1] + r + 15} textAnchor="middle" fontSize={12} fill="currentColor" opacity={0.75} className="halo" strokeWidth={3}>
                  {money(o.cost)} spent
                </text>
              </g>
            );
          })}
          {!rows.length && <text x={W / 2} y={H / 2} textAnchor="middle" fill="currentColor" opacity={0.6}>No spending recorded by this date.</text>}
        </svg>
      </div>
    </>
  );
}
