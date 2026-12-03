// Two-way sync bookkeeping between this browser's edits and the Airtable base. Pure, so it can be tested.
//
// Rule: the most recent edit wins. Every edit made here is stamped with the time it was made. When the
// base comes back, a pending edit is dropped if Airtable's "Last modified" for that record is newer
// (someone changed it in Airtable after we did); otherwise it is pushed. Once pushed, the edit stays on
// screen until the base shows the change, so nothing flickers back.
import type { Dataset } from "./types";
import type { Coll, Overlay } from "./overlay";

export interface Pending {
  coll: Coll;
  id: string;
  op: "save" | "delete";
  at: number; // when the edit was made here (ms)
  prev?: Record<string, unknown>; // the record as it was before the edit, for field-level changes
  synced?: number; // when Airtable accepted it (ms)
  error?: string; // last failure, if any; retried on the next load or on Retry
}
export type PendingMap = Record<string, Pending>;
export const pkey = (coll: Coll, id: string) => `${coll}:${id}`;

const SETTLE_MS = 2 * 60 * 1000;

function dropUpsert(o: Overlay, coll: Coll, id: string): Overlay {
  const up = { ...(o.upserts[coll] ?? {}) };
  delete up[id];
  return { ...o, upserts: { ...o.upserts, [coll]: up } };
}
function dropDelete(o: Overlay, coll: Coll, id: string): Overlay {
  return { ...o, deleted: { ...o.deleted, [coll]: (o.deleted[coll] ?? []).filter((x) => x !== id) } };
}

/** Decide what each pending edit needs now that a fresh copy of the base has arrived. */
export function reconcile(base: Dataset, o: Overlay, pending: PendingMap, now: number): { overlay: Overlay; pending: PendingMap; push: Pending[] } {
  let overlay = o;
  const next: PendingMap = {};
  const push: Pending[] = [];
  for (const [k, p] of Object.entries(pending)) {
    const list = ((base as unknown as Record<string, { id: string }[]>)[p.coll] ?? []);
    const inBase = list.some((r) => r.id === p.id);
    const mod = base.modified?.[p.id] ? Date.parse(base.modified[p.id]) : NaN;
    if (p.synced) {
      // Our write landed. Let the base take over once it shows the change (or after a short wait).
      const shown = p.op === "delete" ? !inBase : Number.isFinite(mod) && mod >= p.synced - 60_000;
      if (shown || now - p.synced > SETTLE_MS) overlay = p.op === "delete" ? dropDelete(overlay, p.coll, p.id) : dropUpsert(overlay, p.coll, p.id);
      else next[k] = p;
      continue;
    }
    if (Number.isFinite(mod) && mod > p.at) {
      // Changed in Airtable after this edit was made: Airtable is more recent, so it wins.
      overlay = p.op === "delete" ? dropDelete(overlay, p.coll, p.id) : dropUpsert(overlay, p.coll, p.id);
      continue;
    }
    if (p.op === "delete" && !inBase && /^rec/.test(p.id)) {
      overlay = dropDelete(overlay, p.coll, p.id); // already gone from the base
      continue;
    }
    next[k] = p;
    if (!p.error) push.push(p);
  }
  return { overlay, pending: next, push };
}

/** After Airtable accepted an edit. A new record moves from its temporary id to its Airtable id. */
export function markSynced(o: Overlay, pending: PendingMap, p: Pending, newId: string, now: number): { overlay: Overlay; pending: PendingMap } {
  const rest = { ...pending };
  const oldKey = pkey(p.coll, p.id);
  const cur = rest[oldKey];
  delete rest[oldKey];
  let overlay = o;
  if (p.op === "save" && newId !== p.id) {
    const rec = overlay.upserts[p.coll]?.[p.id];
    overlay = dropUpsert(overlay, p.coll, p.id);
    if (rec) overlay = { ...overlay, upserts: { ...overlay.upserts, [p.coll]: { ...(overlay.upserts[p.coll] ?? {}), [newId]: { ...rec, id: newId } } } };
  }
  const key = pkey(p.coll, newId);
  if (cur && cur.at > p.at) {
    // Edited again while this write was in flight: keep that newer edit pending, now against the Airtable id.
    rest[key] = { ...cur, id: newId, prev: undefined, at: Math.max(cur.at, now) };
  } else {
    rest[key] = { ...p, id: newId, synced: now, error: undefined };
  }
  return { overlay, pending: rest };
}
