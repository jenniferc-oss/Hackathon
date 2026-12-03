"use client";
import { useRouter } from "next/navigation";
import { DEPARTMENTS } from "@/lib/domain/types";
import { DEPT_COOKIE } from "@/lib/domain/departments";

/** Department choice, remembered in a cookie on this browser so every page can read it. */
export function DeptPicker({ value }: { value: string }) {
  const router = useRouter();
  return (
    <label className="dsel">
      Department
      <select
        aria-label="Department"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          document.cookie = v ? `${DEPT_COOKIE}=${encodeURIComponent(v)}; path=/; max-age=31536000; samesite=lax` : `${DEPT_COOKIE}=; path=/; max-age=0`;
          router.push(v ? "/home" : "/");
          router.refresh();
        }}
      >
        <option value="">Choose your department…</option>
        {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
      </select>
    </label>
  );
}
