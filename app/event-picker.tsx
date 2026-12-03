"use client";
import { useRouter, usePathname } from "next/navigation";

export function EventPicker({ options, value }: { options: { id: string; label: string }[]; value: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <label style={{ display: "inline-grid", gap: 4, fontSize: 14, color: "var(--mut)", marginBottom: 12 }}>
      Event
      <select value={value} onChange={(e) => router.push(`${path}?c=${encodeURIComponent(e.target.value)}`)}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
}
