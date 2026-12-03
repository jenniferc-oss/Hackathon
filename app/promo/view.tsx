"use client";
import Link from "next/link";
import { useData } from "../data-provider";
import { todayIn } from "@/lib/domain/dates";
import { isLive, kindOf, nextSends } from "@/lib/domain/events";
import { promoSchedule } from "@/lib/domain/schedule";
import { fmtDate } from "@/lib/domain/format";
import { confCountry } from "@/lib/domain/countries";
import { Flag } from "../flag";
import { PromoToggle } from "../promo-toggle";


const TONE = { sent: "ok", late: "late", soon: "amber", later: "grey" } as const;

export function PromoView() {
  const { d } = useData();
  const today = todayIn();
  const up = d.conferences.filter((c) => isLive(c, today) && kindOf(c) !== "Opportunity");
  const sentKeys = new Set(d.promoSends.filter((p) => p.sent).map((p) => `${p.conferenceId}|${p.offset}`));
  const next = nextSends(d.conferences, sentKeys, today);
  return (
    <>
      <h1>When to send promotional material</h1>
      <p className="sub">Each conference gets a send schedule counted back from its start date: save-the-date at 90 days, social at 60, print deadline at 45, demo invitations at 30, reminders at 14 and 3, thank-you and nurture after. Click a step to mark it sent.</p>
      <div className="grid2">
        <section>
          {up.length === 0 && <p className="note">Add an upcoming conference to plan sends.</p>}
          {up.map((c) => {
            const sent = new Set(d.promoSends.filter((p) => p.conferenceId === c.id && p.sent).map((p) => p.offset));
            return (
              <div key={c.id} className="card" style={{ marginBottom: 10 }}>
                <div className="row">
                  <span className="ctry"><Flag code={confCountry(c)} /><Link href={`/conferences/${c.id}`}><b>{c.short}</b></Link></span>
                  <span style={{ color: "var(--mut)", fontSize: 14 }}>{fmtDate(c.start)} · {c.city}</span>
                </div>
                <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  {promoSchedule(c, sent, today).map((p) => (
                    <PromoToggle key={p.offset} conferenceId={c.id} offset={p.offset} sent={p.sent} className={`pill ${TONE[p.state]}`} title={`${p.label}. Click to mark ${p.sent ? "not sent" : "sent"}.`} style={{ whiteSpace: "normal", ...(p.sent ? { textDecoration: "line-through" } : {}) }}>
                      {p.sent ? "✓" : "○"} {fmtDate(p.date)} · {p.label.split(":")[0].split("(")[0].trim()}
                    </PromoToggle>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
        <section>
          <h2 style={{ marginTop: 0 }}>Next sends</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Send by</th><th>What</th><th>For</th></tr></thead>
              <tbody>
                {next.slice(0, 10).map((n, i) => (
                  <tr key={i}><td style={{ whiteSpace: "nowrap" }}><b>{fmtDate(n.date)}</b></td><td>{n.label}</td><td>{n.conference.short}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Colours: red = past its send date, amber = due within 14 days, struck through = sent. Click a step to mark it sent.</p>
        </section>
      </div>
    </>
  );
}
