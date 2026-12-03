import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { F, TABLES } from "@/lib/airtable/schema";
import * as M from "@/lib/airtable/map";

// Fixtures shaped like the Airtable REST API with returnFieldsByFieldId=true (selects as strings,
// links as record-id arrays). Values are copied from the synthetic rows in the sandbox base.
describe("record mappers", () => {
  it("maps a conference", () => {
    const c = M.toConference({ id: "recxSjRz8HE6KWTcB", fields: {
      [F.conferences.short]: "APTA CSM", [F.conferences.name]: "APTA Combined Sections Meeting 2027",
      [F.conferences.start]: "2027-02-04", [F.conferences.end]: "2027-02-06", [F.conferences.city]: "Philadelphia, PA",
      [F.conferences.status]: "Booked", [F.conferences.booth]: "1427", [F.conferences.lat]: 39.955, [F.conferences.lon]: -75.159,
      [F.conferences.costRegistration]: 2900, [F.conferences.costBooth]: 14000, [F.conferences.costTravel]: 9800,
      [F.conferences.costShipping]: 3200, [F.conferences.costPrint]: 2100, [F.conferences.appKey]: "csm27",
    } });
    expect(c).toMatchObject({ id: "recxSjRz8HE6KWTcB", short: "APTA CSM", status: "Booked", booth: "1427", costBooth: 14000, appKey: "csm27", kind: "Conference" });
  });
  it("maps a task with its conference link and done flag", () => {
    const t = M.toTask({ id: "rec2IhrYvs0yTrZ2c", fields: {
      [F.tasks.title]: "Confirm exhibitor registration & booth", [F.tasks.conference]: ["recxSjRz8HE6KWTcB"],
      [F.tasks.due]: "2026-10-07", [F.tasks.owner]: "Alex", [F.tasks.category]: "Admin", [F.tasks.done]: true,
    } });
    expect(t).toEqual({ id: "rec2IhrYvs0yTrZ2c", title: "Confirm exhibitor registration & booth", conferenceId: "recxSjRz8HE6KWTcB", due: "2026-10-07", owner: "Alex", category: "Admin", done: true });
  });
  it("treats a missing checkbox as not done and tolerates empty records", () => {
    expect(M.toTask({ id: "r", fields: {} })).toMatchObject({ done: false, title: "Untitled task" });
    expect(M.toConference({ id: "r", fields: {} })).toMatchObject({ status: "Considering", start: "" });
    expect(M.toBooking({ id: "r", fields: {} })).toMatchObject({ status: "Booked", station: 1 });
  });
  it("accepts select values as objects too (MCP shape)", () => {
    expect(M.toLead({ id: "r", fields: { [F.leads.stage]: { id: "sel", name: "Won" }, [F.leads.conference]: [{ id: "recA" }] } })).toMatchObject({ stage: "Won", conferenceId: "recA" });
  });
  it("maps order readiness steps by name", () => {
    const o = M.toOrder({ id: "rec3PCRvCiR5SIRkz", fields: {
      [F.orders.lead]: ["recNFT4hRZCWsuuAr"], [F.orders.path]: "Distributor", [F.orders.owner]: "Sam",
      [F.orders.completed]: ["NDA signed", "Territory & reimbursement assessment"],
    } });
    expect(o).toEqual({ id: "rec3PCRvCiR5SIRkz", leadId: "recNFT4hRZCWsuuAr", path: "Distributor", completed: ["NDA signed", "Territory & reimbursement assessment"], owner: "Sam" });
  });
  it("maps claims with literature links", () => {
    const c = M.toClaim({ id: "r", fields: { [F.claims.claim]: "SAMPLE", [F.claims.jurisdiction]: "United States (FDA)", [F.claims.product]: "Trexo Home", [F.claims.literature]: ["rec8IrlZmJawmmbVW"], [F.claims.status]: "Sample (not approved)" } });
    expect(c).toMatchObject({ jurisdiction: "United States (FDA)", literatureIds: ["rec8IrlZmJawmmbVW"], status: "Sample (not approved)" });
  });
});

describe("PHI boundary in the schema map", () => {
  // Free-text notes fields that exist in the base but must never be requested.
  const LEAD_NOTES = "fldm7Sw1sbilmhiQq";
  const ORDER_NOTES = "fld5AmAQawD5DzeUM";
  const all = Object.values(F).flatMap((t) => Object.values(t));
  it("never requests lead or order-readiness notes", () => {
    expect(all).not.toContain(LEAD_NOTES);
    expect(all).not.toContain(ORDER_NOTES);
  });
  it("maps only the 17 CC tables", () => {
    expect(Object.keys(TABLES).sort()).toEqual(Object.keys(F).sort());
    expect(new Set(Object.values(TABLES)).size).toBe(17);
  });
  it("has no field that names a patient, date of birth or contact detail", () => {
    const keys = Object.values(F).flatMap((t) => Object.keys(t));
    for (const k of keys) expect(k).not.toMatch(/patient|child|dob|birth|email|phone|address|diagnos|gait/i);
  });
});

describe("repository hygiene (public repo)", () => {
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      if (["node_modules", ".next", ".git"].includes(f)) continue;
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|json|md|css|example|mjs)$/.test(f)) files.push(p);
    }
  };
  walk(path.resolve(__dirname, ".."));
  const BASE_ID = new RegExp("\\bapp" + "[A-Za-z0-9]{14}\\b");
  const TOKEN = new RegExp("\\bpat" + "[A-Za-z0-9]{14}\\.[a-f0-9]{64}\\b");
  it("commits no Airtable base id or personal access token", () => {
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) {
      const s = readFileSync(f, "utf8");
      expect(BASE_ID.test(s), f).toBe(false);
      expect(TOKEN.test(s), f).toBe(false);
    }
  });
});

describe("team settings row", () => {
  it("reads the row, falls back to defaults, and writes back the same values", async () => {
    const { toSettings, settingsFields } = await import("@/lib/airtable/map");
    const { DEFAULT_SETTINGS } = await import("@/lib/domain/types");
    expect(toSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    const s = toSettings({ id: "recSSSSSSSSSSSSSS", fields: { [F.settings.team]: "Ana, Bo ", [F.settings.stations]: 3, [F.settings.dayStart]: "8am", [F.settings.homeRegion]: "Nowhere" } });
    expect(s.team).toEqual(["Ana", "Bo"]);
    expect(s.stations).toBe(3);
    expect(s.dayStart).toBe(DEFAULT_SETTINGS.dayStart); // not HH:MM
    expect(s.homeRegion).toBe(DEFAULT_SETTINGS.homeRegion);
    const back = settingsFields(s);
    expect(Object.keys(back).every((k) => k in F.settings)).toBe(true);
    const rec = { id: "x", fields: Object.fromEntries(Object.entries(back).map(([k, v]) => [(F.settings as Record<string, string>)[k], v])) };
    expect(toSettings(rec)).toEqual(s);
  });
});
