// Edits kept in the viewer's browser, laid over the server's dataset (sample data or a read-only base).
// Nothing here is shared between viewers: each browser keeps its own copy until it resets.
import type { Dataset, Settings } from "./types";

export const EDITABLE = [
  "conferences", "tasks", "leads", "contacts", "devices", "shipments", "printOrders",
  "bookings", "social", "consents", "expenses", "orders", "promoSends",
] as const;
export type Coll = (typeof EDITABLE)[number];
type Rec = { id: string };

export interface Overlay {
  v: 1;
  upserts: Partial<Record<Coll, Record<string, Rec>>>;
  deleted: Partial<Record<Coll, string[]>>;
  settings?: Partial<Settings>;
}

export const emptyOverlay = (): Overlay => ({ v: 1, upserts: {}, deleted: {} });

/** Parse what was stored, dropping anything malformed instead of failing the page. */
export function parseOverlay(raw: string | null | undefined): Overlay {
  try {
    const o = JSON.parse(raw ?? "");
    if (o && o.v === 1 && typeof o.upserts === "object" && typeof o.deleted === "object") return o as Overlay;
  } catch {}
  return emptyOverlay();
}

function mergeList<T extends Rec>(base: readonly T[], up: Record<string, Rec> | undefined, del: string[] | undefined): T[] {
  const gone = new Set(del ?? []);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const r of base) {
    if (gone.has(r.id)) continue;
    seen.add(r.id);
    out.push((up?.[r.id] as T | undefined) ?? r);
  }
  for (const [id, r] of Object.entries(up ?? {})) if (!seen.has(id) && !gone.has(id)) out.push(r as T);
  return out;
}

export function applyOverlay(base: Dataset, o: Overlay): Dataset {
  const d = { ...base } as Dataset;
  for (const k of EDITABLE) (d as unknown as Record<string, Rec[]>)[k] = mergeList((base as unknown as Record<string, Rec[]>)[k] ?? [], o.upserts[k], o.deleted[k]);
  d.conferences = [...d.conferences].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  if (o.settings) d.settings = { ...base.settings, ...o.settings };
  return d;
}

export function withUpsert(o: Overlay, k: Coll, r: Rec): Overlay {
  return { ...o, upserts: { ...o.upserts, [k]: { ...(o.upserts[k] ?? {}), [r.id]: r } } };
}

export function withDelete(o: Overlay, k: Coll, id: string): Overlay {
  const up = { ...(o.upserts[k] ?? {}) };
  delete up[id];
  return { ...o, upserts: { ...o.upserts, [k]: up }, deleted: { ...o.deleted, [k]: [...new Set([...(o.deleted[k] ?? []), id])] } };
}

export const editCount = (o: Overlay) =>
  Object.values(o.upserts).reduce((n, m) => n + Object.keys(m ?? {}).length, 0) +
  Object.values(o.deleted).reduce((n, l) => n + (l?.length ?? 0), 0) +
  (o.settings ? 1 : 0);

export const newId = (k: Coll) => `${k}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
