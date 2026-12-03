import { describe, expect, it } from "vitest";
import { toFields, SYNCED, isRecId } from "@/lib/airtable/write";
import { reconcile, markSynced, pkey, type PendingMap } from "@/lib/domain/sync";
import { emptyOverlay, withUpsert, withDelete, EDITABLE } from "@/lib/domain/overlay";
import { SAMPLE } from "@/lib/data/sample";
import type { Dataset } from "@/lib/domain/types";

const REC = "recAAAAAAAAAAAAAA";
const CONF = "recCCCCCCCCCCCCCC";

describe("airtable field mapping", () => {
  it("syncs every editable collection", () => {
    for (const k of EDITABLE) expect(SYNCED[k], k).toBeTruthy();
  });
  it("maps a task, with links as record-id arrays and blanks cleared", () => {
    expect(toFields("tasks", { id: REC, title: "Book hotels", conferenceId: CONF, due: "2027-06-01", owner: "", done: true })).toEqual({
      title: "Book hotels", conference: [CONF], due: "2027-06-01", owner: null, category: null, done: true,
    });
  });
  it("drops links to records that are not in Airtable", () => {
    expect(toFields("tasks", { title: "x", conferenceId: "conferences-abc" }).conference).toEqual([]);
  });
  it("sends only changed fields when given the previous record", () => {
    const prev = { id: REC, name: "Sam Lee", stage: "New", next: "2027-01-01", owner: "Bayne" };
    expect(toFields("leads", { ...prev, stage: "Contacted" }, prev)).toEqual({ stage: "Contacted" });
  });
  it("never maps notes or other unlisted fields", () => {
    expect(Object.keys(toFields("leads", { id: REC, name: "A", notes: "secret" }))).not.toContain("notes");
    expect(isRecId("tasks-123")).toBe(false);
  });
});

const base = (modified: Record<string, string>, extra: Partial<Dataset> = {}): Dataset => ({ ...SAMPLE, ...extra, modified });
const lead = { id: REC, name: "Clinic A", type: "Clinician", stage: "New" as const };

describe("most recent edit wins", () => {
  it("drops a local edit when Airtable changed the record later", () => {
    const o = withUpsert(emptyOverlay(), "leads", { ...lead, stage: "Won" } as never);
    const p: PendingMap = { [pkey("leads", REC)]: { coll: "leads", id: REC, op: "save", at: Date.parse("2027-01-01T10:00:00Z") } };
    const r = reconcile(base({ [REC]: "2027-01-01T10:05:00.000Z" }, { leads: [lead] }), o, p, Date.parse("2027-01-01T10:06:00Z"));
    expect(r.overlay.upserts.leads?.[REC]).toBeUndefined();
    expect(r.pending).toEqual({});
    expect(r.push).toEqual([]);
  });
  it("pushes a local edit made after the last Airtable change", () => {
    const o = withUpsert(emptyOverlay(), "leads", { ...lead, stage: "Won" } as never);
    const p: PendingMap = { [pkey("leads", REC)]: { coll: "leads", id: REC, op: "save", at: Date.parse("2027-01-01T10:10:00Z") } };
    const r = reconcile(base({ [REC]: "2027-01-01T10:05:00.000Z" }, { leads: [lead] }), o, p, Date.parse("2027-01-01T10:11:00Z"));
    expect(r.overlay.upserts.leads?.[REC]).toBeTruthy();
    expect(r.push.map((x) => x.id)).toEqual([REC]);
  });
  it("keeps a pushed edit on screen until the base shows it, then lets the base take over", () => {
    const o = withUpsert(emptyOverlay(), "leads", { ...lead, stage: "Won" } as never);
    const at = Date.parse("2027-01-01T10:10:00Z");
    const p: PendingMap = { [pkey("leads", REC)]: { coll: "leads", id: REC, op: "save", at, synced: at + 1000 } };
    const stale = reconcile(base({ [REC]: "2027-01-01T09:00:00.000Z" }, { leads: [lead] }), o, p, at + 5000);
    expect(stale.overlay.upserts.leads?.[REC]).toBeTruthy();
    const fresh = reconcile(base({ [REC]: "2027-01-01T10:10:01.000Z" }, { leads: [lead] }), o, p, at + 25000);
    expect(fresh.overlay.upserts.leads?.[REC]).toBeUndefined();
    expect(fresh.pending).toEqual({});
  });
  it("moves a new record to its Airtable id once created", () => {
    const tmp = "leads-tmp1";
    const o = withUpsert(emptyOverlay(), "leads", { ...lead, id: tmp } as never);
    const p = { coll: "leads" as const, id: tmp, op: "save" as const, at: 1 };
    const m = markSynced(o, { [pkey("leads", tmp)]: p }, p, REC, 2);
    expect(m.overlay.upserts.leads?.[tmp]).toBeUndefined();
    expect(m.overlay.upserts.leads?.[REC]).toMatchObject({ id: REC });
    expect(m.pending[pkey("leads", REC)]).toMatchObject({ id: REC, synced: 2 });
  });
  it("keeps a newer edit made while a write was in flight", () => {
    const o = withUpsert(emptyOverlay(), "leads", { ...lead, stage: "Proposal" } as never);
    const sent = { coll: "leads" as const, id: REC, op: "save" as const, at: 1 };
    const newer = { ...sent, at: 5 };
    const m = markSynced(o, { [pkey("leads", REC)]: newer }, sent, REC, 3);
    expect(m.pending[pkey("leads", REC)].synced).toBeUndefined();
  });
  it("clears a delete once the record is gone from the base", () => {
    const o = withDelete(emptyOverlay(), "leads", REC);
    const p: PendingMap = { [pkey("leads", REC)]: { coll: "leads", id: REC, op: "delete", at: 1, synced: 2 } };
    const r = reconcile(base({}, { leads: [] }), o, p, 3);
    expect(r.overlay.deleted.leads).toEqual([]);
  });
});

describe("edits made before writes were on", () => {
  it("finds browser-only edits, marks which can go to Airtable, and can drop them", async () => {
    const { strays, dropEdits } = await import("@/lib/domain/sync");
    const { syncable } = await import("@/lib/airtable/write");
    const { newId } = await import("@/lib/domain/overlay");
    const base = { ...SAMPLE, tasks: [{ ...SAMPLE.tasks[0], id: REC }] } as Dataset;
    const fresh = newId("tasks");
    let o = withUpsert(emptyOverlay(), "tasks", { ...base.tasks[0], title: "Changed" } as { id: string });
    o = withUpsert(o, "tasks", { ...base.tasks[0], id: fresh, title: "New" } as { id: string });
    o = withUpsert(o, "tasks", { ...base.tasks[0], id: "t-sample-1", title: "Sample edit" } as { id: string });
    o = withDelete(o, "leads", "recLLLLLLLLLLLLLL");
    const pend: PendingMap = {};
    const s = strays(base, o, pend, syncable);
    const by = Object.fromEntries(s.map((x) => [x.id, x.sendable]));
    expect(by).toEqual({ [REC]: true, [fresh]: true, "t-sample-1": false, recLLLLLLLLLLLLLL: false });
    // Already queued edits are not strays.
    pend[pkey("tasks", REC)] = { coll: "tasks", id: REC, op: "save", at: 1 };
    expect(strays(base, o, pend, syncable).map((x) => x.id)).not.toContain(REC);
    const cleared = dropEdits(o, s);
    expect(strays(base, cleared, {}, syncable)).toEqual([]);
  });
});
