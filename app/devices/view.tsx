"use client";
import { AddButton, EditButton, useData } from "../data-provider";
import { deviceClashes } from "@/lib/domain/logistics";
import { DEVICE_TYPES } from "@/lib/domain/types";
import { todayIn } from "@/lib/domain/dates";


export function DevicesView() {
  const { d } = useData();
  const today = todayIn();
  const clashes = deviceClashes(d.devices, d.shipments, d.conferences);
  return (
    <>
      <div className="row"><h1>Devices</h1><span className="sp" /><AddButton k="devices" label="Device or booth" defaults={{ type: "THEO" }} /></div>
      <p className="sub">Booths and demo devices: where each one is and which event it is booked for. THEO is for US events only; TRO is never sent to US events.</p>
      {clashes.map((c, i) => <p key={i} className="note warn">{c.device} is assigned to {c.a} and {c.b}, whose dates overlap.</p>)}
      {DEVICE_TYPES.map((type) => {
        const ds = d.devices.filter((x) => x.type === type).sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
        if (!ds.length) return null;
        return (
          <section key={type}>
            <h2>{type}</h2>
            <div className="scroll"><table>
              <thead><tr><th>Device</th><th>Condition</th><th>Stored at</th><th>Booked for</th><th /></tr></thead>
              <tbody>{ds.map((x) => {
                const c = d.conferences.find((o) => o.id === x.bookedForId);
                const live = c && c.end >= today;
                return <tr key={x.id}><td>{x.name}</td><td>{x.condition ?? "—"}</td><td>{x.place ?? "—"}</td><td>{c ? <span className={`pill ${live ? "blue" : "grey"}`}>{c.short}</span> : <span className="pill ok">Free</span>}</td><td><EditButton k="devices" id={x.id} /></td></tr>;
              })}</tbody>
            </table></div>
          </section>
        );
      })}
    </>
  );
}
