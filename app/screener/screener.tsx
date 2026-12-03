"use client";
import { useState } from "react";
import { SCREENER_QUESTIONS, screenerVerdict } from "@/lib/domain/screener";

const COLOR = { decline: "var(--red)", review: "var(--amber)", eligible: "var(--green)" } as const;

export function Screener() {
  const [a, setA] = useState<Record<string, string>>({});
  const v = screenerVerdict(a);
  return (
    <form onSubmit={(e) => e.preventDefault()} autoComplete="off">
      {SCREENER_QUESTIONS.map((q) => (
        <fieldset key={q.key} className="q" style={{ border: 0, margin: 0 }}>
          <legend style={{ fontWeight: 500, padding: 0, marginBottom: 6 }}>{q.text}</legend>
          <div className="opts">
            {q.options.map((o) => (
              <label key={o}>
                <input type="radio" name={q.key} value={o} checked={a[q.key] === o} onChange={() => setA({ ...a, [q.key]: o })} />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div style={{ margin: "16px 0" }} aria-live="polite">
        {v ? (
          <div className="result" style={{ background: COLOR[v.kind] }}>
            {v.title}
            <div style={{ fontWeight: 400, marginTop: 4 }}>{v.action}</div>
          </div>
        ) : (
          <p className="note">Answer every question to see the triage result.</p>
        )}
      </div>
      <button type="button" onClick={() => setA({})}>Clear</button>
    </form>
  );
}
