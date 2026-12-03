"use client";
import Link from "next/link";
import { useData } from "./data-provider";

export function EditBanner() {
  const { source, writes, offReason, edits, reset, sync } = useData();
  if (source === "airtable" && writes) {
    return (
      <div className={`banner editbar ${sync.error ? "warn" : ""}`}>
        <span>
          Live Airtable base: your changes save to Airtable, and changes made in Airtable show here within about 20 seconds. The most recent edit wins.
          {sync.waiting ? ` Saving ${sync.waiting} change${sync.waiting === 1 ? "" : "s"}…` : ""}
          {sync.error ? ` Not saved to Airtable yet: ${sync.error}` : ""}
        </span>
        {sync.error ? <button type="button" className="sm" onClick={sync.retry}>Retry</button> : null}
        {sync.stray ? (
          <>
            <span>
              {" "}{sync.stray} earlier change{sync.stray === 1 ? " is" : "s are"} only in this browser, from before Airtable sync was on.
            </span>
            <button type="button" className="sm" onClick={sync.sendStray} title="Sends changes to records that are in the base and any new records. Changes to sample data are dropped.">Send to Airtable</button>
            <button type="button" className="sm" onClick={() => confirm("Throw away the earlier changes kept only in this browser?") && sync.discardStray()}>Discard</button>
          </>
        ) : null}
      </div>
    );
  }
  return (
    <div className="banner editbar">
      <span>
        {source === "sample" ? "Showing synthetic sample data." : "Showing the Airtable base (read only)."} You can add and edit records: changes are saved in this browser only
        {edits ? ` (${edits} so far)` : ""}.
        {source === "airtable" && offReason ? ` Airtable writes are off: ${offReason}` : ""}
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
