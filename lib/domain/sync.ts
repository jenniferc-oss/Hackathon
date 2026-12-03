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

/** Is this a temporary id the app gave a record made here (see newId)? */
export const isTempId = (coll: Coll, id: string) => new RegExp(`^${coll}-[a-z0-9]{9,}$`).test(id);

export interface Stray { coll: Coll; id: string; op: "save" | "delete"; sendable: boolean }

/**
 * Edits in this browser that are not queued for Airtable: made before writes were turned on.
 * Sendable ones change or delete a record the base has, or create a new one. The rest (edits to
 * sample data, or to records no longer in the base) can only be discarded.
 */
export function strays(base: Dataset, o: Overlay, pending: PendingMap, synced: (c: Coll) => boolean): Stray[] {
  const out: Stray[] = [];
  const has = (c: Coll, id: string) => ((base as unknown as Record<string, { id: string }[]>)[c] ?? []).some((r) => r.id === id);
  for (const [c, m] of Object.entries(o.upserts) as [Coll, Record<string, unknown>][]) {
    if (!synced(c)) continue;
    for (const id of Object.keys(m ?? {})) {
      if (pending[pkey(c, id)]) continue;
      out.push({ coll: c, id, op: "save", sendable: has(c, id) || isTempId(c, id) });
    }
  }
  for (const [c, l] of Object.entries(o.deleted) as [Coll, string[]][]) {
    if (!synced(c)) continue;
    for (const id of l ?? []) {
      if (pending[pkey(c, id)]) continue;
      out.push({ coll: c, id, op: "delete", sendable: has(c, id) });
    }
  }
  return out;
}

/** Drop edits from the overlay (used to discard strays that can't or shouldn't be sent). */
export function dropEdits(o: Overlay, list: Pick<Stray, "coll" | "id" | "op">[]): Overlay {
  let out = o;
  for (const s of list) out = s.op === "delete" ? dropDelete(out, s.coll, s.id) : dropUpsert(out, s.coll, s.id);
  return out;
}
