import "server-only";
import { F, TABLES, type TableKey } from "./schema";
import type { AirtableRecord } from "./map";

const API = "https://api.airtable.com/v0";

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

/** Every record of a CC table, only the mapped fields, keyed by field id. Cached for 60 s. */
export async function listAll(table: TableKey): Promise<AirtableRecord[]> {
  const { base } = config();
  const out: AirtableRecord[] = [];
  let offset: string | undefined;
  do {
    const q = new URLSearchParams({ returnFieldsByFieldId: "true", pageSize: "100" });
    for (const id of Object.values(F[table])) q.append("fields[]", id);
    if (offset) q.set("offset", offset);
    const page = (await call(`${API}/${base}/${TABLES[table]}?${q}`, { next: { revalidate: 60, tags: [`at:${table}`] } })) as {
      records: AirtableRecord[];
      offset?: string;
    };
    out.push(...page.records);
    offset = page.offset;
  } while (offset);
  return out;
}

/** Update one record's mapped fields. Only tables and fields in the allow-list can be written. */
export async function updateRecord<T extends TableKey>(table: T, id: string, fields: Partial<Record<keyof (typeof F)[T], unknown>>) {
  const { base } = config();
  if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new Error("Bad record id");
  const map = F[table] as Record<string, string>;
  const body: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (!(k in map)) throw new Error(`Field ${k} is not writable`);
    body[map[k]] = v;
  }
  return call(`${API}/${base}/${TABLES[table]}/${id}?returnFieldsByFieldId=true`, { method: "PATCH", body: JSON.stringify({ fields: body }), cache: "no-store" });
}
