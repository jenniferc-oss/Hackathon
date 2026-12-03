"use client";
import Link from "next/link";
import { useData } from "./data-provider";

export function EditBanner() {
  const { source, edits, reset } = useData();
  return (
    <div className="banner editbar">
      <span>
        {source === "sample" ? "Showing synthetic sample data." : "Showing the Airtable base (read only)."} You can add and edit records: changes are saved in this browser only
        {edits ? ` (${edits} so far)` : ""}.
      </span>
      {edits > 0 && (
        <>
          <button type="button" className="sm" onClick={() => confirm("Throw away every change saved in this browser?") && reset()}>Reset</button>
          <Link href="/setup" className="btn sm">Setup</Link>
        </>
      )}
    </div>
  );
}
