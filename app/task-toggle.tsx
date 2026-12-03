"use client";
import { useState, useTransition } from "react";
import { setTaskDone } from "./actions";
import { useData } from "./data-provider";

/** Ticks a task done. With Airtable writes on it writes to the base; otherwise it is saved in this browser. */
export function TaskToggle({ id, done, label }: { id: string; done: boolean; enabled?: boolean; label: string }) {
  const { d, save, source, writes } = useData();
  const [, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      <input
        type="checkbox"
        checked={done}
        aria-label={`Done: ${label}`}
        onChange={(e) => {
          const next = e.target.checked;
          const t = d.tasks.find((x) => x.id === id);
          if (!t) return;
          save("tasks", { ...t, done: next });
          if (source === "airtable" && writes)
            start(async () => {
              const r = await setTaskDone(id, next);
              setErr(r.ok ? undefined : r.error);
            });
        }}
      />
      {err && <small className="late">{err}</small>}
    </label>
  );
}
