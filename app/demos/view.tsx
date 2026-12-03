"use client";
import { AddButton, useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { demoGrid, doubleBookings, eventDays, slotTimes } from "@/lib/domain/demos";
import { fmtDate } from "@/lib/domain/format";
import { EventPicker } from "../event-picker";


export function DemosView({ sp }: { sp: { c?: string } }) {
  const { c: cid } = sp;
  const { d, openForm } = useData();
  const nextRef = (pre: string, list: { ref?: string }[]) => `${pre}-${String(Math.max(100, ...list.map((x) => Number(String(x.ref ?? "").split("-")[1]) || 0)) + 1).padStart(pre === "M" ? 4 : 3, "0")}`;

  const today = todayIn();
  const upcoming = d.conferences.filter((c) => c.end >= today && c.status !== "Done");
  const c = d.conferences.find((x) => x.id === cid) ?? upcoming.find((x) => d.bookings.some((b) => b.conferenceId === x.id)) ?? upcoming[0];
  if (!c) return <><h1>Demo bookings</h1><p className="note">No upcoming events.</p></>;
  const grid = demoGrid(c, d.bookings, d.settings);
  const cell = new Map(grid.map((g) => [`${g.date}|${g.time}|${g.station}`, g]));
  const stations = Array.from({ length: Math.max(1, d.settings.stations) }, (_, i) => i + 1);
  const dupes = doubleBookings(d.bookings.filter((b) => b.conferenceId === c.id));
  const booked = grid.filter((g) => g.booking).length;
  const tone = (s?: string) => (s === "Clinician review" ? " r" : s === "Likely eligible" ? "" : " r");
  return (
    <>
      <div className="row"><h1>Demo bookings</h1><span className="sp" /><AddButton k="bookings" label="Booking" defaults={{ conferenceId: c.id, date: c.start, time: d.settings.dayStart, station: 1, status: "Booked", screening: "Pending", ref: nextRef("D", d.bookings) }} /></div>
      <p className="sub">Booth demo slots by day, time and station. Bookings carry a reference, age band and screening result only.</p>
      <EventPicker value={c.id} options={upcoming.map((x) => ({ id: x.id, label: `${x.short} · ${fmtDate(x.start)}` }))} />
      <p>{booked} of {grid.length} slots booked · {d.settings.slotMinutes}-minute slots, {d.settings.dayStart}–{d.settings.dayEnd}, {stations.length} stations.</p>
      {dupes.map((g, i) => <p key={i} className="note warn">Double-booked: {g.map((b) => b.ref).join(" and ")} at {fmtDate(g[0].date)} {g[0].time}, station {g[0].station}.</p>)}
      {eventDays(c).map((day) => (
        <section key={day} className="cal">
          <h2>{fmtDate(day)}</h2>
          <table>
            <thead><tr><th>Time</th>{stations.map((s) => <th key={s}>Station {s}</th>)}</tr></thead>
            <tbody>{slotTimes(d.settings).map((t) => (
              <tr key={t}><td style={{ textAlign: "left" }}>{t}</td>{stations.map((s) => {
                const b = cell.get(`${day}|${t}|${s}`)?.booking;
                return (
                  <td key={s}>
                    {b ? (
                      <button type="button" className={`slot-b${b.status === "Completed" ? " c" : tone(b.screening)}`} title={`${b.screening ?? ""} · ${b.status} · click to edit`} onClick={() => openForm("bookings", b.id)}>{b.ref} · {b.ageBand}</button>
                    ) : (
                      <button type="button" className="slot-free" aria-label={`Book ${fmtDate(day)} ${t}, station ${s}`} onClick={() => openForm("bookings", undefined, { conferenceId: c.id, date: day, time: t, station: s, status: "Booked", screening: "Pending", ref: nextRef("D", d.bookings) })}>+</button>
                    )}
                  </td>
                );
              })}</tr>
            ))}</tbody>
          </table>
        </section>
      ))}
      <p className="note">Click an empty slot to book it, or a booking to change it. Blue: likely eligible. Amber: clinician review or pending screen. Green: demo completed.</p>
    </>
  );
}
