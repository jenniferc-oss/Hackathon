"use client";
// "Where we're going": every event as a station (device photo in a status-coloured ring, numbered in
// date order), dashed routes from home base to upcoming events, and where each device is. Ported from the prototype.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { confCountry, countryName } from "@/lib/domain/countries";
import { confRegion } from "@/lib/domain/logistics";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";
import { HOME, MAP_VIEWS, STATUS_COLOUR, devicePins, type MapView } from "@/lib/domain/places";
import { DEVICE_TYPES, type Conference, type Device, type DeviceType } from "@/lib/domain/types";
import { fmtDate } from "@/lib/domain/format";

const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
const LAND = feature(topo, topo.objects.land);
const GRATICULE = geoGraticule10();

export function ConferenceMap({ conferences, devices, today }: { conferences: Conference[]; devices: Device[]; today: string }) {
  const [view, setView] = useState<MapView>("na");
  const [show, setShow] = useState<Set<DeviceType>>(() => new Set(DEVICE_TYPES));
  const [pick, setPick] = useState<string>("");
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 420 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(280, e.contentRect.width), h: Math.max(280, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w: W, h: H } = size;
  const projection = useMemo(() => {
    const [[x0, y0], [x1, y1]] = MAP_VIEWS[view].box;
    return geoNaturalEarth1().fitExtent([[18, 18], [W - 18, H - 18]], { type: "MultiPoint", coordinates: [[x0, y0], [x1, y1], [x0, y1], [x1, y0]] });
  }, [view, W, H]);
  const path = geoPath(projection);
  const all = useMemo(() => [...conferences].sort((a, b) => (a.start < b.start ? -1 : 1)), [conferences]);
  const pins = devicePins(devices, conferences, show, today);
  const home = projection([HOME.lon, HOME.lat]);
  const inView = (p: [number, number] | null): p is [number, number] => !!p && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H;
  const picked = all.find((c) => c.id === pick);
  const match = (c: Conference) => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const k = confCountry(c);
    const hay = [c.city, c.venue, c.short, c.name, c.audience, confRegion(c), k ? countryName(k) : ""].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  };
  const shown = q ? all.filter(match) : all;

  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        {(Object.keys(MAP_VIEWS) as MapView[]).map((k) => (
          <button key={k} className={`sm ${view === k ? "pri" : ""}`} aria-pressed={view === k} onClick={() => setView(k)}>{MAP_VIEWS[k].label}</button>
        ))}
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search city, country or event…"
          aria-label="Search the map by city, country or event"
          style={{ flex: 1, minWidth: 180, maxWidth: 320, font: "inherit", fontSize: 15, padding: "6px 10px", border: "1px solid var(--line)", borderRadius: 8, background: "var(--card)", color: "var(--ink)", minHeight: 36 }}
        />
        {q && <><span style={{ fontSize: 14, color: "var(--mut)" }}>{shown.length} of {all.length} match</span><button className="sm" onClick={() => setQ("")}>Clear</button></>}
        <span className="sp" />
        <span style={{ fontSize: 14, color: "var(--mut)" }}>Show on map:</span>
        {DEVICE_TYPES.map((t) => (
          <label key={t} className="tog">
            <input type="checkbox" checked={show.has(t)} onChange={(e) => { const n = new Set(show); if (e.target.checked) n.add(t); else n.delete(t); setShow(n); }} />
            {t === "Booth" ? "Booths" : t}
          </label>
        ))}
      </div>
      <div ref={box} className="roimap confmap">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map of conference locations and devices">
          <rect width={W} height={H} className="sea" />
          <path d={path(GRATICULE) ?? undefined} fill="none" stroke="currentColor" opacity={0.08} />
          <path d={path(LAND) ?? undefined} className="land" />
          {shown.filter((c) => c.status !== "Done" && c.end >= today && c.lat != null && c.lon != null).map((c) => (
            <path key={`r-${c.id}`} d={path({ type: "LineString", coordinates: [[HOME.lon, HOME.lat], [c.lon!, c.lat!]] }) ?? undefined} fill="none" stroke="#0a5cff" strokeWidth={1.5} strokeDasharray="4 4" opacity={0.55} />
          ))}
          {inView(home) && (
            <g>
              <rect x={home[0] - 7} y={home[1] - 7} width={14} height={14} fill="currentColor" />
              <text x={home[0] + 11} y={home[1] + 4} fontSize={12} fontWeight={700} fill="currentColor" className="halo" strokeWidth={3}>{HOME.name}</text>
            </g>
          )}
          {/* The picked station is drawn last so it sits on top of any neighbours it overlaps. */}
          {all.map((c, i) => [c, i] as const).filter(([c]) => !q || match(c)).sort(([a], [b]) => Number(a.id === pick) - Number(b.id === pick)).map(([c, i]) => {
            if (c.lat == null || c.lon == null) return null;
            const p = projection([c.lon, c.lat]);
            if (!inView(p)) return null;
            const on = pick === c.id, R = on ? 24 : 19, r = on ? 20 : 15.5, col = STATUS_COLOUR[c.status] ?? "#999";
            const bx = p[0] + (on ? 18 : 14), by = p[1] + (on ? 16 : 13);
            return (
              <g key={c.id} className="pin" role="button" tabIndex={0} aria-label={`${c.short}, ${c.city}, ${fmtDate(c.start)}, ${c.status}`}
                onClick={() => setPick(on ? "" : c.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick(on ? "" : c.id); } }}>
                <title>{`${c.short} — ${c.city}, ${fmtDate(c.start)}`}</title>
                <circle cx={p[0]} cy={p[1]} r={R} fill={col} stroke={on ? "currentColor" : "none"} strokeWidth={2} />
                <clipPath id={`pc-${c.id}`}><circle cx={p[0]} cy={p[1]} r={r} /></clipPath>
                <circle cx={p[0]} cy={p[1]} r={r} fill="#fff" />
                <image href="/device.png" x={p[0] - r} y={p[1] - r} width={2 * r} height={2 * r} clipPath={`url(#pc-${c.id})`} preserveAspectRatio="xMidYMid slice" />
                <circle cx={bx} cy={by} r={8} fill={col} stroke="#fff" strokeWidth={1.5} />
                <text x={bx} y={by + 4} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff">{i + 1}</text>
                {on && <text x={p[0]} y={p[1] - 28} textAnchor="middle" fontSize={13} fontWeight={800} fill="currentColor" className="halo" strokeWidth={4}>{c.short}</text>}
              </g>
            );
          })}
          {pins.map((pin) => {
            const p = projection([pin.lon, pin.lat]);
            if (!p) return null;
            const txt = pin.names.join(" · "), w = Math.min(320, txt.length * 6.4 + 18), y = p[1] + 17;
            return (
              <g key={`${pin.lat},${pin.lon}`} pointerEvents="none">
                <rect x={p[0] - w / 2} y={y - 11} width={w} height={19} rx={9} className="devlab" />
                <text x={p[0]} y={y + 2} textAnchor="middle" fontSize={11} fontWeight={700} className="devtxt">{txt}</text>
              </g>
            );
          })}
        </svg>
      </div>
      {picked && (
        <div className="card row" style={{ marginTop: 10 }}>
          <span><b>{all.indexOf(picked) + 1}. {picked.short}</b> · {picked.city} · {fmtDate(picked.start)}–{fmtDate(picked.end)} · <span style={{ color: STATUS_COLOUR[picked.status] }}>{picked.status}</span></span>
          <span className="sp" />
          <Link href={`/conferences/${picked.id}`} className="btn sm">Open details, clearances and equipment</Link>
        </div>
      )}
    </>
  );
}
