"use client";
import { useData } from "./data-provider";

/** Ticks a task done. Saved like any other edit: to Airtable when sync is on, otherwise in this browser. */
export function TaskToggle({ id, done, label }: { id: string; done: boolean; enabled?: boolean; label: string }) {
  const { d, save } = useData();
  return (
    <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      <input
        type="checkbox"
        checked={done}
        aria-label={`Done: ${label}`}
        onChange={(e) => {
          const t = d.tasks.find((x) => x.id === id);
          if (t) save("tasks", { ...t, done: e.target.checked });
        }}
      />
    </label>
  );
}
