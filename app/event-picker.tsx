"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

/** A select that writes its value to one query parameter, keeping the others. */
export function QueryPicker({ options, value, param = "c", label = "Event" }: { options: { id: string; label: string }[]; value: string; param?: string; label?: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <label style={{ display: "inline-grid", gap: 4, fontSize: 14, color: "var(--mut)", marginBottom: 12 }}>
      {label}
      <select
        value={value}
        onChange={(e) => {
          const q = new URLSearchParams(sp.toString());
          if (e.target.value) q.set(param, e.target.value);
          else q.delete(param);
          router.push(`${path}?${q}`);
        }}
      >
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
}

export const EventPicker = QueryPicker;
