import "server-only";
import { F, MODIFIED, TABLES, type TableKey } from "./schema";
import type { AirtableRecord } from "./map";

// AIRTABLE_API_URL exists only so tests can point the app at a local stand-in.
const API = process.env.AIRTABLE_API_URL || "https://api.airtable.com/v0";

function config() {
  const token = process.env.AIRTABLE_TOKEN;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!token || !base) throw new Error("AIRTABLE_TOKEN and AIRTABLE_BASE_ID must be set when DATA_SOURCE=airtable");
  if (!/^app[A-Za-z0-9]{14}$/.test(base)) throw new Error("AIRTABLE_BASE_ID is not a base id");
  return { token, base };
}

// Airtable allows 5 requests/second per base. Space calls 220 ms apart within this process.
let nextSlot = 0;
async function throttle() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + 220;
  if (wait) await new Promise((r) => setTimeout(r, wait));
}

async function call(url: string, init: RequestInit & { next?: { revalidate: number; tags?: string[] } } = {}, attempt = 0): Promise<unknown> {
  const { token } = config();
  await throttle();
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers } });
  if (res.status === 429 && attempt < 3) {
    await new Promise((r) => setTimeout(r, 30_000 / 4)); // Airtable asks for a 30 s back-off; we retry sooner but at most 3 times
    return call(url, init, attempt + 1);
  }
  if (!res.ok) throw new Error(`Airtable ${res.status} on ${new URL(url).pathname}`); // never echo the token or body
  return res.json();
}

/** Every record of a CC table, only the mapped fields (plus Last modified), keyed by field id. Cached for 15 s. */
export async function listAll(table: TableKey): Promise<AirtableRecord[]> {
  const { base } = config();
  const out: AirtableRecord[] = [];
  let offset: string | undefined;
  do {
    const q = new URLSearchParams({ returnFieldsByFieldId: "true", pageSize: "100" });
    for (const id of Object.values(F[table])) q.append("fields[]", id);
    if (MODIFIED[table]) q.append("fields[]", MODIFIED[table]!);
    if (offset) q.set("offset", offset);
    const page = (await call(`${API}/${base}/${TABLES[table]}?${q}`, { next: { revalidate: 15, tags: [`at:${table}`] } })) as {
      records: AirtableRecord[];
      offset?: string;
    };
    out.push(...page.records);
    offset = page.offset;
  } while (offset);
  return out;
}

/** Update one record's mapped fields. Only tables and fields in the allow-list can be written. */
function byFieldId(table: TableKey, fields: Record<string, unknown>) {
  const map = F[table] as Record<string, string>;
  const body: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (!(k in map) || k === "appKey") throw new Error(`Field ${k} is not writable`);
    body[map[k]] = v;
  }
  return body;
}
const RW: readonly TableKey[] = ["conferences", "tasks", "leads", "network", "devices", "shipments", "printOrders", "bookings", "social", "orders", "promoSends", "expenses", "consents", "settings"];
function writable(table: TableKey) {
  if (!RW.includes(table)) throw new Error(`${table} is read only`); // claims, clearances, literature are RA-owned
}

/** Update one record's mapped fields. Only CC tables and fields in the allow-list can be written. */
export async function updateRecord<T extends TableKey>(table: T, id: string, fields: Partial<Record<keyof (typeof F)[T], unknown>>) {
  const { base } = config();
  writable(table);
  if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new Error("Bad record id");
  const body = byFieldId(table, fields as Record<string, unknown>);
  return call(`${API}/${base}/${TABLES[table]}/${id}?returnFieldsByFieldId=true`, { method: "PATCH", body: JSON.stringify({ fields: body, typecast: true }), cache: "no-store" });
}

/** Create one record; returns its new record id. */
export async function createRecord(table: TableKey, fields: Record<string, unknown>): Promise<string> {
  const { base } = config();
  writable(table);
  const body = byFieldId(table, fields);
  const r = (await call(`${API}/${base}/${TABLES[table]}?returnFieldsByFieldId=true`, { method: "POST", body: JSON.stringify({ fields: body, typecast: true }), cache: "no-store" })) as { id: string };
  return r.id;
}

/** Delete one record (Airtable keeps it in the base's trash for 7 days). */
export async function deleteRecord(table: TableKey, id: string) {
  const { base } = config();
  writable(table);
  if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new Error("Bad record id");
  return call(`${API}/${base}/${TABLES[table]}/${id}`, { method: "DELETE", cache: "no-store" });
}
