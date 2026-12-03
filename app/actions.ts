"use server";
import { updateTag } from "next/cache";
import { createRecord, deleteRecord, updateRecord } from "@/lib/airtable/client";
import { SYNCED, isRecId, toFields } from "@/lib/airtable/write";
import { writesEnabled } from "@/lib/data";
import { FORMS, phiFlag, validate } from "@/lib/domain/forms";
import { EDITABLE, type Coll } from "@/lib/domain/overlay";
import { settingsFields } from "@/lib/airtable/map";
import { REGIONS, type Settings } from "@/lib/domain/types";

export type SyncResult = { ok: true; id: string } | { ok: false; error: string };

const isColl = (k: unknown): k is Coll => typeof k === "string" && (EDITABLE as readonly string[]).includes(k);

/** Server-side PHI check: same rules as the forms, so nothing patient-like reaches the base even if the browser is bypassed. */
function phiError(coll: Coll, rec: Record<string, unknown>): string {
  if (coll !== "promoSends" && coll in FORMS) {
    const err = validate(coll as Exclude<Coll, "promoSends">, rec);
    const phi = Object.values(err).find((m) => /patient|looks like/i.test(m));
    if (phi) return phi;
  }
  for (const v of Object.values(rec)) if (typeof v === "string" && phiFlag(v)) return `This looks like ${phiFlag(v)}. Patient details can't be saved here.`;
  return "";
}

/**
 * Write one app record to Airtable. Existing records (rec… ids) are patched with only the fields that
 * changed since `prev`, so the most recent edit to each field wins; new records are created.
 */
export async function syncSave(coll: Coll, rec: Record<string, unknown>, prev?: Record<string, unknown>): Promise<SyncResult> {
  if (!writesEnabled()) return { ok: false, error: "Airtable writes are off." };
  if (!isColl(coll) || !SYNCED[coll] || !rec || typeof rec !== "object") return { ok: false, error: "Bad input" };
  const phi = phiError(coll, rec);
  if (phi) return { ok: false, error: phi };
  const table = SYNCED[coll]!;
  try {
    let id = String(rec.id ?? "");
    if (isRecId(id)) {
      const fields = toFields(coll, rec, prev);
      if (Object.keys(fields).length) await updateRecord(table, id, fields as never);
    } else {
      id = await createRecord(table, toFields(coll, rec));
    }
    updateTag(`at:${table}`);
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Airtable write failed" };
  }
}

export async function syncDelete(coll: Coll, id: string): Promise<SyncResult> {
  if (!writesEnabled()) return { ok: false, error: "Airtable writes are off." };
  if (!isColl(coll) || !SYNCED[coll]) return { ok: false, error: "Bad input" };
  if (!isRecId(id)) return { ok: true, id }; // never reached Airtable
  try {
    await deleteRecord(SYNCED[coll]!, id);
    updateTag(`at:${SYNCED[coll]}`);
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Airtable delete failed" };
  }
}

/** Save the team settings to the base's settings row (created if the table is empty). */
export async function syncSettings(s: Settings, id?: string): Promise<SyncResult> {
  if (!writesEnabled()) return { ok: false, error: "Airtable writes are off." };
  const okNum = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  const hhmm = (v: unknown) => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);
  if (
    !s || !Array.isArray(s.team) || !s.team.every((t) => typeof t === "string") || !s.home || typeof s.home.name !== "string" ||
    ![s.stations, s.slotMinutes, s.transitDomestic, s.transitInternational, s.home.lat, s.home.lon].every(okNum) ||
    !hhmm(s.dayStart) || !hhmm(s.dayEnd) || !(REGIONS as readonly string[]).includes(s.homeRegion)
  ) return { ok: false, error: "Bad input" };
  for (const t of [...s.team, s.home.name]) {
    const why = phiFlag(t);
    if (why) return { ok: false, error: `This looks like ${why}. Settings hold team names and places only.` };
  }
  try {
    const fields = settingsFields(s);
    let rid = id ?? "";
    if (isRecId(rid)) await updateRecord("settings", rid, fields as never);
    else rid = await createRecord("settings", { name: "Team settings", ...fields });
    updateTag("at:settings");
    return { ok: true, id: rid };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Airtable write failed" };
  }
}
