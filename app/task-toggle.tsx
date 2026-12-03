"use client";
import { useOptimistic, useTransition, useState } from "react";
import { setTaskDone } from "./actions";

export function TaskToggle({ id, done, enabled, label }: { id: string; done: boolean; enabled: boolean; label: string }) {
  const [opt, setOpt] = useOptimistic(done);
  const [, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }} title={enabled ? undefined : "Read only"}>
      <input
        type="checkbox"
        checked={opt}
        disabled={!enabled}
        aria-label={`Done: ${label}`}
        onChange={(e) => {
          const next = e.target.checked;
          start(async () => {
            setOpt(next);
            const r = await setTaskDone(id, next);
            setErr(r.ok ? undefined : r.error);
          });
        }}
      />
      {err && <small className="late">{err}</small>}
    </label>
  );
}
