import { describe, expect, it } from "vitest";
import { questionBlock, snapshot, toolAction, type Snapshot } from "@/lib/domain/copilot";
import { SAMPLE } from "@/lib/data/sample";

const today = "2027-01-15";
const s: Snapshot = snapshot(SAMPLE, today);

describe("copilot", () => {
  it("builds a snapshot with no free-text notes", () => {
    expect(s.conferences.length).toBeGreaterThan(0);
    expect(JSON.stringify(s)).not.toMatch(/"notes"/);
  });
  it("turns add_task into a task for the matching conference", () => {
    const c = s.conferences[0];
    const a = toolAction("add_task", { title: "Book hotels", conference: c.short, due: "2027-06-01", owner: "Srishti" }, s, "Logistics");
    expect(a).toEqual({ kind: "add", coll: "tasks", rec: { title: "Book hotels", conferenceId: c.id, due: "2027-06-01", done: false, category: "Logistics", owner: "Srishti" }, label: `Added task: Book hotels (${c.short}, due 2027-06-01)` });
  });
  it("rejects bad dates, unknown conferences and PHI-looking text", () => {
    const c = s.conferences[0].short;
    expect(() => toolAction("add_task", { title: "x", conference: c, due: "June 1" }, s)).toThrow(/YYYY-MM-DD/);
    expect(() => toolAction("add_task", { title: "x", conference: "nope-zzz", due: "2027-06-01" }, s)).toThrow(/No conference/);
    expect(() => toolAction("add_task", { title: "Call family, DOB 2019", conference: c, due: "2027-06-01" }, s)).toThrow(/date of birth/);
  });
  it("updates exactly one lead", () => {
    const l = s.leads[0];
    const a = toolAction("update_lead", { lead: l.name, stage: "Contacted" }, s);
    expect(a).toMatchObject({ kind: "update", coll: "leads", id: l.id, patch: { stage: "Contacted" } });
    expect(() => toolAction("update_lead", { lead: l.name, stage: "Maybe" }, s)).toThrow(/stage/);
  });
  it("opens known pages only", () => {
    expect(toolAction("open_page", { page: "crm" }, s)).toMatchObject({ kind: "open", href: "/leads" });
    expect(() => toolAction("open_page", { page: "admin" }, s)).toThrow();
  });
  it("blocks questions with patient-looking details", () => {
    expect(questionBlock("What's overdue?")).toBe("");
    expect(questionBlock("child's MRN is 1234")).toMatch(/medical record/);
  });
});
