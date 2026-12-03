import { searchIndex, searchRun } from "@/lib/domain/search";
import { applyOverlay, editCount, emptyOverlay, parseOverlay, withDelete, withUpsert } from "@/lib/domain/overlay";
import { phiFlag, validate } from "@/lib/domain/forms";
import { consentFolder, consentGaps, consentOk, eventStats, nextSends, splitByKind } from "@/lib/domain/events";
import { DEPTS, asDept, deptKpis, sharedFor } from "@/lib/domain/departments";
import { byCountry, countryCode, confCountry } from "@/lib/domain/countries";
import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "@/lib/domain/dates";
import { offsetDate, orderProgress, promoSchedule, tMinus, taskTemplateFor } from "@/lib/domain/schedule";
import { boothKit, confRegion, destinationChecklist, deviceAllowed, deviceClashes, isInternational } from "@/lib/domain/logistics";
import { assembleClaimsPack } from "@/lib/domain/claims";
import { impact, impactByCountry, roiAsOf, roiMonths } from "@/lib/domain/impact";
import { COST_GROUPS, costOf, countryOf, groupSum, lineAmount, tripBudget } from "@/lib/domain/costs";
import { tasksByPerson } from "@/lib/domain/tasks";
import { screenerVerdict, SCREENER_QUESTIONS } from "@/lib/domain/screener";
import { demoGrid, doubleBookings, slotTimes } from "@/lib/domain/demos";
import { alerts } from "@/lib/domain/alerts";
import { fmtDate, monthYear, money, pct, tLabel, times } from "@/lib/domain/format";
import { SAMPLE } from "@/lib/data/sample";
import { devicePins } from "@/lib/domain/places";
import { DEFAULT_SETTINGS, type Conference } from "@/lib/domain/types";

const conf = (o: Partial<Conference> = {}): Conference => ({ id: "c", short: "CSM", name: "CSM", start: "2027-02-04", end: "2027-02-06", city: "Philadelphia, PA", status: "Booked", lat: 39.9, lon: -75.1, ...o });

describe("dates", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2027-02-04", -120)).toBe("2026-10-07");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("counts days between dates", () => expect(daysBetween("2027-02-04", "2026-10-07")).toBe(-120));
  it("rejects non-ISO input", () => expect(() => addDays("Feb 4", 1)).toThrow());
});

describe("task template and T-minus", () => {
  it("counts negative offsets from the start and positive ones from the end", () => {
    const c = conf();
    expect(offsetDate(c, -1)).toBe("2027-02-03");
    expect(offsetDate(c, 0)).toBe("2027-02-04");
    expect(offsetDate(c, 1)).toBe("2027-02-07");
  });
  it("matches the Airtable T-minus formula on the seeded rows", () => {
    // Airtable: "Confirm exhibitor registration & booth" for APTA CSM, due 2026-10-07 → -120
    expect(tMinus({ due: "2026-10-07" }, { start: "2027-02-04" })).toBe(-120);
    // Airtable: RESNA "Reserve demo device(s)…", due 2027-02-28, start 2027-04-29 → -60
    expect(tMinus({ due: "2027-02-28" }, { start: "2027-04-29" })).toBe(-60);
    expect(tMinus({}, { start: "2027-04-29" })).toBeNull();
  });
  it("uses the template for the event kind", () => {
    expect(taskTemplateFor(conf())).toHaveLength(12);
    expect(taskTemplateFor(conf({ kind: "Roadshow" }))).toHaveLength(14);
    expect(taskTemplateFor(conf({ kind: "Opportunity" }))).toHaveLength(13);
    expect(taskTemplateFor(conf())[0]).toMatchObject({ offset: -120, due: "2026-10-07", category: "Admin" });
  });
});

describe("promo schedule", () => {
  it("marks sent, late, soon and later steps", () => {
    const s = promoSchedule(conf(), new Set([-90]), "2026-12-03");
    expect(s.find((x) => x.offset === -90)?.state).toBe("sent");
    expect(s.find((x) => x.offset === -60)).toMatchObject({ date: "2026-12-06", state: "soon" });
    expect(s.find((x) => x.offset === 14)?.state).toBe("later");
    expect(promoSchedule(conf(), new Set(), "2026-12-10").find((x) => x.offset === -60)?.state).toBe("late");
  });
});

describe("order readiness", () => {
  it("matches completed steps by name and ignores unknown names", () => {
    const p = orderProgress("Distributor", ["NDA signed", "Territory & reimbursement assessment", "Something renamed"]);
    expect(p).toMatchObject({ done: 2, total: 7, next: "Regulatory registration in territory" });
  });
  it("handles an unknown path", () => expect(orderProgress("Nope", [])).toMatchObject({ done: 0, total: 0 }));
});

describe("region and logistics rules", () => {
  it("infers region from the city", () => {
    expect(confRegion(conf())).toBe("United States (FDA)");
    expect(confRegion(conf({ city: "Halifax, NS" }))).toBe("Canada (Health Canada)");
    expect(confRegion(conf({ city: "Athens, Greece" }))).toBe("European Union (EU MDR)");
    expect(confRegion(conf({ city: "Guadalajara, Mexico" }))).toBe("Mexico (COFEPRIS)");
    expect(confRegion(conf({ city: "London" }))).toBe("United Kingdom (UKCA / MHRA)");
    expect(confRegion(conf({ city: "Tokyo", name: "X" }))).toBe("Other / not set");
    expect(confRegion(conf({ city: "Tokyo", region: "Canada (Health Canada)" }))).toBe("Canada (Health Canada)");
  });
  it("flags international events by coordinates", () => {
    expect(isInternational(conf())).toBe(false);
    expect(isInternational(conf({ lat: 37.98, lon: 23.73 }))).toBe(true);
    expect(isInternational(conf({ lat: 20.67, lon: -103.35 }))).toBe(false); // north of 14°N counts as North America (prototype rule)
  });
  it("applies the THEO/TRO rule", () => {
    expect(deviceAllowed({ type: "THEO" }, conf()).ok).toBe(true);
    expect(deviceAllowed({ type: "TRO" }, conf()).ok).toBe(false);
    expect(deviceAllowed({ type: "THEO" }, conf({ city: "Athens, Greece" })).reason).toMatch(/only allowed at US/);
    expect(deviceAllowed({ type: "TRO" }, conf({ city: "Athens, Greece" })).ok).toBe(true);
    expect(deviceAllowed({ type: "TRO" }, conf({ city: "Tokyo", name: "" })).reason).toMatch(/region first/);
    expect(deviceAllowed({ type: "Booth" }, conf({ city: "Tokyo", name: "" })).ok).toBe(true);
  });
  it("finds device clashes on overlapping dates only", () => {
    const a = conf({ id: "a", short: "A" }), b = conf({ id: "b", short: "B", start: "2027-02-06", end: "2027-02-08" }), z = conf({ id: "z", short: "Z", start: "2027-03-01", end: "2027-03-02" });
    const dev = [{ id: "d", name: "THEO 1", type: "THEO" as const, bookedForId: "a" }];
    expect(deviceClashes(dev, [{ id: "s", item: "x", deviceId: "d", conferenceId: "b", direction: "Outbound", status: "Packed" }], [a, b, z])).toEqual([{ device: "THEO 1", a: "A", b: "B" }]);
    expect(deviceClashes(dev, [{ id: "s", item: "x", deviceId: "d", conferenceId: "z", direction: "Outbound", status: "Packed" }], [a, b, z])).toEqual([]);
  });
  it("builds the booth kit with transit from settings", () => {
    const k = boothKit(conf(), DEFAULT_SETTINGS);
    expect(k.ship[0].date).toBe(addDays("2027-02-04", -10));
    expect(k.ship.at(-1)).toMatchObject({ direction: "Return", date: "2027-02-07" });
    expect(k.print.every((p) => p.date === "2026-12-21")).toBe(true);
    expect(boothKit(conf({ lat: 37.98, lon: 23.73 }), DEFAULT_SETTINGS).ship[0].date).toBe(addDays("2027-02-04", -21));
  });
  it("adds carnet and customs steps only away from the home region, and warns on open clearances", () => {
    const us = destinationChecklist(conf(), [], [], DEFAULT_SETTINGS);
    expect(us.map((x) => x.title).some((t) => t.includes("Carnet"))).toBe(true);
    expect(us[0].warn).toBe(true);
    const ca = destinationChecklist(conf({ city: "Toronto, ON" }), [{ id: "1", region: "Canada (Health Canada)", product: "Trexo Home", status: "Registered" }], ["THEO 1"], DEFAULT_SETTINGS);
    expect(ca.some((x) => x.title.includes("Carnet"))).toBe(false);
    expect(ca.some((x) => x.title.includes("signage"))).toBe(false);
    expect(ca.find((x) => x.title.includes("serial"))).toMatchObject({ warn: false, note: "THEO 1" });
    expect([...ca].map((x) => x.due)).toEqual([...ca.map((x) => x.due)].sort());
  });
});

describe("claims pack", () => {
  const c = conf();
  const claims = [
    { id: "1", claim: "A", jurisdiction: "United States (FDA)" as const, product: "Trexo Home" as const, literatureIds: ["l"], status: "RA approved" as const },
    { id: "2", claim: "B", jurisdiction: "United States (FDA)" as const, product: "Trexo Plus" as const, literatureIds: [], status: "Sample (not approved)" as const },
    { id: "3", claim: "C", jurisdiction: "United States (FDA)" as const, product: "Trexo Plus" as const, literatureIds: [], status: "Withdrawn" as const },
    { id: "4", claim: "D", jurisdiction: "Canada (Health Canada)" as const, product: "Trexo Plus" as const, literatureIds: [], status: "RA approved" as const },
  ];
  it("keeps only the event's jurisdiction and drops withdrawn claims", () => {
    const p = assembleClaimsPack(c, [], claims, [{ id: "l", title: "One-pager", docNo: "LIT-1", rev: "A" }], "2026-12-03");
    expect(p.claims.map((x) => x.id)).toEqual(["1", "2"]);
    expect(p.unapproved).toBe(1);
    expect(p.text).toContain("Literature: One-pager (LIT-1 rev A)");
    expect(p.text).toContain("Not an RA release");
  });
  it("refuses to export unapproved claims when required", () => {
    const p = assembleClaimsPack(c, [], claims, [], "2026-12-03", { requireApproved: true });
    expect(p.exportable).toBe(false);
    expect(p.text).toBe("");
  });
  it("copies claim wording verbatim and never invents any", () => {
    const p = assembleClaimsPack(c, [], claims, [], "2026-12-03");
    for (const x of p.claims) expect(p.text).toContain(x.claim);
  });
});

describe("impact", () => {
  const leads = [
    { id: "1", name: "x", type: "", conferenceId: "c", stage: "Won" as const, value: 2000, sale: 2500 },
    { id: "2", name: "y", type: "", conferenceId: "c", stage: "Proposal" as const, value: 4000 },
    { id: "3", name: "z", type: "", conferenceId: "c", stage: "Lost" as const, value: 9999 },
    { id: "4", name: "w", type: "", conferenceId: "c", stage: "Won" as const, value: 1500 },
  ];
  const noShow = [{ id: "b", ref: "D", conferenceId: "c", date: "", time: "", station: 1, status: "No-show" as const }];
  it("uses the sale amount, falls back to value, and leaves pipeline out of ROI", () => {
    const r = impact(conf({ costRegistration: 1000, costBooth: 3000, badgeScans: 200 }), { leads, bookings: noShow, contacts: [], expenses: [] });
    expect(r).toMatchObject({ cost: 4000, leads: 4, salesWon: 2, won: 4000, pipeline: 4000, demos: 0, scans: 200 });
    expect(r.roi).toBeCloseTo(1);
    expect(r.conversion).toBeCloseTo(0.5);
    expect(r.costPerSale).toBe(2000);
    expect(r.weightedReturn).toBeCloseTo(1.25);
  });
  it("returns null ratios when there is no cost, lead or sale", () => {
    expect(impact(conf(), { leads: [], bookings: [], contacts: [], expenses: [] })).toMatchObject({ roi: null, conversion: null, costPerSale: null, costPerLead: null });
  });
  it("lets itemised expenses replace the event-record cost", () => {
    const c = conf({ costBooth: 9999 });
    expect(costOf(c, [])).toBe(9999);
    const ex = [{ id: "e", conferenceId: "c", category: "Flights" as const, amount: 1200, status: "Estimate" as const }];
    expect(costOf(c, ex)).toBe(1200);
    expect(groupSum(c, ex, COST_GROUPS[0][1])).toBe(1200);
    expect(groupSum(c, ex, COST_GROUPS[1][1])).toBe(0);
  });
  it("groups by country, best ROI first", () => {
    const us = conf({ id: "us", costBooth: 1000 });
    const gr = conf({ id: "gr", city: "Athens, Greece", lat: 37.98, lon: 23.73, costBooth: 1000 });
    const ls = [{ id: "1", name: "", type: "", conferenceId: "gr", stage: "Won" as const, value: 3000 }, { id: "2", name: "", type: "", conferenceId: "us", stage: "Won" as const, value: 500 }];
    const rows = impactByCountry([us, gr], { leads: ls, bookings: [], contacts: [], expenses: [] });
    expect(rows.map((r) => [r.country, r.roi])).toEqual([["Greece", 3], ["USA", 0.5]]);
  });
  it("counts ROI over time from event start and sale close", () => {
    const c = conf({ id: "c", costBooth: 1000 });
    const ls = [{ id: "1", name: "", type: "", conferenceId: "c", stage: "Won" as const, value: 3000, closed: "2027-05-10" }];
    const inp = { leads: ls, bookings: [], contacts: [], expenses: [] };
    expect(roiAsOf([c], inp, "2027-01-31")).toEqual([]);
    expect(roiAsOf([c], inp, "2027-02-28")).toEqual([{ country: "USA", cost: 1000, won: 0, salesWon: 0, roi: 0, lat: 39.9, lon: -75.1 }]);
    expect(roiAsOf([conf({ lat: undefined, lon: undefined, costBooth: 5 })], inp, "2027-02-28")[0]).not.toHaveProperty("lat");
    expect(roiAsOf([c], inp, "2027-05-31")[0].roi).toBe(3);
    expect(roiMonths([c], "2026-12-03")).toEqual(["2027-02-28"]);
    expect(roiMonths([conf({ start: "2026-11-15", end: "2027-01-02" })], "2026-12-03")).toEqual(["2026-11-30", "2026-12-31", "2027-01-31"]);
  });
});

describe("costs", () => {
  it("derives the country from the region and city", () => {
    expect(countryOf(conf())).toBe("USA");
    expect(countryOf(conf({ city: "Galway, Ireland" }))).toBe("Ireland");
    expect(countryOf(conf({ city: "Halifax, NS" }))).toBe("Canada");
    expect(countryOf(conf({ city: "Tokyo", name: "" }))).toBe("Not set");
    expect(countryOf(conf({ country: "Japan" }))).toBe("Japan");
  });
  it("computes a line from people × units × unit cost unless an amount is given", () => {
    expect(lineAmount({ people: 3, units: 4, unitCost: 100 })).toBe(1200);
    expect(lineAmount({ units: 2, unitCost: 50 })).toBe(100);
    expect(lineAmount({ people: 3, units: 4, unitCost: 100, amount: 999 })).toBe(999);
  });
  it("builds trip budget lines and drops empty ones", () => {
    const L = tripBudget({ people: 3, nights: 4, days: 3, flight: 700, hotel: 250, rooms: 0.5, meals: 80, cab: 60, transfers: 0 });
    expect(L.map((l) => [l.category, l.amount])).toEqual([["Flights", 2100], ["Hotels", 1500], ["Meals & per diem", 720], ["Cabs & ground transport", 180]]);
    expect(tripBudget({ people: 0, nights: 0, days: 0, flight: 0, hotel: 0, rooms: 1, meals: 0, cab: 0, transfers: 0 })).toEqual([]);
  });
  it("sample APTA CSM lines add up to the event-record total", () => {
    const c = SAMPLE.conferences.find((x) => x.id === "csm27")!;
    expect(costOf(c, SAMPLE.expenses)).toBe(costOf(c, []));
  });
});

describe("tasks by person", () => {
  it("groups open tasks in the window and adds Unassigned", () => {
    const rows = tasksByPerson([
      { id: "1", title: "a", due: "2026-12-01", owner: "Sam", done: false },
      { id: "2", title: "b", due: "2026-12-05", owner: "Sam", done: true },
      { id: "3", title: "c", due: "2027-06-01", owner: "Sam", done: false },
      { id: "4", title: "d", due: "2026-12-04", done: false },
    ], ["Sam", "Alex"], "2026-12-03");
    expect(rows.find((r) => r.person === "Sam")?.tasks).toMatchObject([{ id: "1", overdue: true }]);
    expect(rows.find((r) => r.person === "Unassigned")?.tasks).toHaveLength(1);
  });
});

describe("booth screener (triage aid)", () => {
  const all = (o: Record<string, string> = {}) => ({ age: "6–10", size: "Yes", stand: "Yes", contr: "No", surg: "No", hip: "No", seiz: "No", skin: "No", guard: "Yes", ...o });
  it("waits for every answer", () => expect(screenerVerdict({ age: "6–10" })).toBeNull());
  it("offers a slot when nothing is flagged", () => expect(screenerVerdict(all())?.kind).toBe("eligible"));
  it("routes 'Not sure' and under-2 to the clinician", () => {
    expect(screenerVerdict(all({ hip: "Not sure" }))?.kind).toBe("review");
    expect(screenerVerdict(all({ age: "Under 2" }))?.kind).toBe("review");
  });
  it("declines on any ruling-out answer, adults, or no guardian", () => {
    expect(screenerVerdict(all({ seiz: "Yes", hip: "Not sure" }))?.kind).toBe("decline");
    expect(screenerVerdict(all({ age: "18+" }))?.kind).toBe("decline");
    expect(screenerVerdict(all({ guard: "No" }))?.kind).toBe("decline");
  });
  it("asks nothing that identifies a person", () => {
    for (const q of SCREENER_QUESTIONS) expect(q.text).not.toMatch(/name|birth|email|phone|address/i);
  });
});

describe("demo grid", () => {
  it("builds slots from settings", () => {
    const t = slotTimes({ dayStart: "09:00", dayEnd: "10:00", slotMinutes: 30 });
    expect(t).toEqual(["09:00", "09:30", "10:00"]);
    expect(slotTimes({ dayStart: "00:00", dayEnd: "23:59", slotMinutes: 5 })).toHaveLength(40);
  });
  it("places live bookings and frees cancelled ones", () => {
    const s = { ...DEFAULT_SETTINGS, dayStart: "10:00", dayEnd: "10:30" };
    const g = demoGrid(conf({ end: "2027-02-04" }), [
      { id: "1", ref: "D-1", conferenceId: "c", date: "2027-02-04", time: "10:00", station: 1, status: "Booked" },
      { id: "2", ref: "D-2", conferenceId: "c", date: "2027-02-04", time: "10:30", station: 2, status: "Cancelled" },
    ], s);
    expect(g).toHaveLength(4);
    expect(g.filter((x) => x.booking).map((x) => x.booking!.ref)).toEqual(["D-1"]);
  });
  it("detects double bookings", () => {
    const b = { conferenceId: "c", date: "d", time: "t", station: 1, status: "Booked" as const };
    expect(doubleBookings([{ id: "1", ref: "a", ...b }, { id: "2", ref: "b", ...b }, { id: "3", ref: "c", ...b, status: "Cancelled" }])).toHaveLength(1);
  });
});

describe("alerts on the sample data", () => {
  it("surfaces overdue tasks and promo steps due this week", () => {
    const a = alerts(SAMPLE, "2026-12-03");
    expect(a.length).toBeGreaterThan(0);
    expect(a.some((x) => x.late)).toBe(true);
    expect(a.some((x) => x.text.startsWith("Promo:") && x.text.includes("APTA CSM") && x.text.includes("Save-the-date"))).toBe(false); // sent
    expect(a.some((x) => x.text.startsWith("Promo:") && x.text.includes("Abilities LA"))).toBe(true); // -45 step unsent
    expect(a.map((x) => x.date)).toEqual([...a.map((x) => x.date)].sort());
  });
});

describe("format", () => {
  it("formats without the runtime locale", () => {
    expect(fmtDate("2027-02-04")).toBe("Feb 4");
    expect(fmtDate(undefined)).toBe("—");
    expect(money(1234567.4)).toBe("$1,234,567");
    expect(tLabel(-3)).toBe("T-3");
    expect(tLabel(2)).toBe("T+2");
    expect(pct(0.256)).toBe("26%");
    expect(pct(null)).toBe("—");
    expect(times(1.25)).toBe("1.3×");
    expect(monthYear("2027-02-28")).toBe("Feb 2027");
  });
});

describe("overview map device labels", () => {
  const evs = [conf({ id: "up", lat: 40, lon: -75, end: "2027-02-06" }), conf({ id: "past", lat: 1, lon: 1, end: "2026-01-01" })];
  const dev = (id: string, type: "THEO" | "TRO" | "Booth", place?: string, bookedForId?: string) => ({ id, name: id, type, place, bookedForId });
  it("puts booked devices at an upcoming event, others at their storage place, grouped", () => {
    const pins = devicePins([dev("T1", "THEO", "Chicago, US", "up"), dev("T2", "THEO", "Chicago, US"), dev("T3", "THEO", "Chicago, US", "past"), dev("B1", "Booth")], evs, new Set(["THEO", "Booth"] as const), "2026-12-03");
    expect(pins).toEqual([
      { lat: 40, lon: -75, names: ["T1"] },
      { lat: 41.88, lon: -87.63, names: ["T2", "T3"] },
      { lat: 43.65, lon: -79.38, names: ["B1"] },
    ]);
  });
  it("hides device types that are toggled off and skips unknown places", () => {
    expect(devicePins([dev("R1", "TRO", "London, UK"), dev("T1", "THEO", "Nowhere")], evs, new Set(["THEO"] as const), "2026-12-03")).toEqual([]);
  });
});

describe("countries and flags", () => {
  it("derives the country from city text, provinces before US states", () => {
    expect(countryCode("Halifax, NS")).toBe("CA");
    expect(countryCode("Ottawa, ON")).toBe("CA");
    expect(countryCode("Philadelphia, PA")).toBe("US");
    expect(countryCode("New York metro area")).toBe("US");
    expect(countryCode("Guadalajara, Mexico")).toBe("MX");
    expect(countryCode("Galway, Ireland")).toBe("IE");
    expect(countryCode("Venue TBC")).toBe("");
  });
  it("prefers the event's own country field", () => {
    expect(confCountry({ city: "Somewhere, PA", country: "Greece" })).toBe("GR");
  });
  it("groups events by country, most events first", () => {
    const cs = [
      { id: "a", city: "Athens, Greece", start: "2027-06-09" },
      { id: "b", city: "Denver, CO", start: "2027-09-22" },
      { id: "c", city: "Chicago, IL", start: "2027-03-01" },
      { id: "d", city: "Venue TBC", start: "2027-01-01" },
    ] as never[];
    const g = byCountry(cs);
    expect(g.map((x) => x.name)).toEqual(["United States", "Country TBC", "Greece"]);
    expect(g[0].from).toBe("2027-03-01");
    expect(g[0].events).toHaveLength(2);
  });
});

describe("department views", () => {
  it("accepts only known departments", () => {
    expect(asDept("Sales")).toBe("Sales");
    expect(asDept("sales")).toBe("");
    expect(asDept(undefined)).toBe("");
  });
  it("adds Overview and Checklist as shared tabs only when missing", () => {
    expect(sharedFor("Sales")).toEqual(["/", "/checklist"]);
    expect(sharedFor("Logistics")).toEqual(["/"]);
    expect(sharedFor("Admin")).toEqual([]);
  });
  it("gives every department four KPIs on the sample data", () => {
    for (const k of Object.keys(DEPTS) as (keyof typeof DEPTS)[]) {
      const kp = deptKpis(k, SAMPLE, "2026-12-03");
      expect(kp).toHaveLength(4);
      for (const [v] of kp) expect(String(v)).not.toMatch(/NaN|undefined/);
    }
  });
  it("counts a device as available unless booked for an event still to come", () => {
    const d = { ...SAMPLE, devices: [{ id: "x", name: "THEO 1", type: "THEO", bookedForId: "cpa26" }, { id: "y", name: "THEO 2", type: "THEO", bookedForId: "csm27" }] } as typeof SAMPLE;
    expect(deptKpis("Clinical", d, "2026-12-03")[2][0]).toBe("1 / 2");
  });
});

describe("roadshows, opportunities, promo and consent", () => {
  const T = "2026-12-03";
  it("splits events of a kind into upcoming and past", () => {
    const r = splitByKind(SAMPLE.conferences, "Roadshow", T);
    expect(r.upcoming.map((c) => c.id)).toEqual(["rs-clinic27"]);
    expect(r.past.map((c) => c.id)).toEqual(["rs-ottawa26"]);
  });
  it("counts tasks, demos, leads and devices for an event", () => {
    const s = eventStats(SAMPLE.conferences.find((c) => c.id === "csm27")!, SAMPLE);
    expect(s.demos).toBe(7);
    expect(s.devices).toEqual(["THEO 1"]);
  });
  it("lists unsent promo steps from today, skipping other opportunities and sent steps", () => {
    const sent = new Set(["csm27|-60"]);
    const n = nextSends(SAMPLE.conferences, sent, T);
    expect(n.some((x) => x.conference.kind === "Opportunity")).toBe(false);
    expect(n.some((x) => x.conference.id === "csm27" && x.date === addDays("2027-02-04", -60))).toBe(false);
    expect(n.every((x) => x.date >= T)).toBe(true);
    expect([...n].map((x) => x.date)).toEqual([...n].map((x) => x.date).sort());
  });
  it("only treats signed, stored, postable, in-date consent as OK", () => {
    const base = { id: "x", ref: "M-1", signed: "2026-01-01", stored: true, clips: 0, scope: "Photo only" as const };
    expect(consentOk(base, T)).toBe(true);
    expect(consentOk({ ...base, signed: undefined }, T)).toBe(false);
    expect(consentOk({ ...base, stored: false }, T)).toBe(false);
    expect(consentOk({ ...base, scope: "Internal use only (not for posting)" }, T)).toBe(false);
    expect(consentOk({ ...base, expires: "2026-11-30" }, T)).toBe(false);
    expect(consentOk(undefined, T)).toBe(false);
  });
  it("names folders year-event / ref and finds posts waiting on consent", () => {
    expect(consentFolder(SAMPLE.consents[0], SAMPLE.conferences)).toBe("2026-aap-2026/M-0101");
    expect(consentGaps(SAMPLE.social, SAMPLE.consents, T).map((x) => x.id)).toEqual(["soc-ballgame-0"]);
  });
});

describe("browser edits overlay", () => {
  it("adds, replaces and deletes records without touching the base", () => {
    let o = emptyOverlay();
    o = withUpsert(o, "tasks", { ...SAMPLE.tasks[0], done: !SAMPLE.tasks[0].done } as never);
    o = withUpsert(o, "tasks", { id: "new-1", title: "New task", done: false } as never);
    o = withDelete(o, "leads", SAMPLE.leads[0].id);
    const d = applyOverlay(SAMPLE, o);
    expect(d.tasks).toHaveLength(SAMPLE.tasks.length + 1);
    expect(d.tasks[0].done).toBe(!SAMPLE.tasks[0].done);
    expect(d.leads.some((l) => l.id === SAMPLE.leads[0].id)).toBe(false);
    expect(SAMPLE.leads.some((l) => l.id === SAMPLE.leads[0].id)).toBe(true);
    expect(editCount(o)).toBe(3);
  });
  it("deleting a record added in this browser removes it", () => {
    let o = withUpsert(emptyOverlay(), "devices", { id: "x", name: "THEO 9", type: "THEO" } as never);
    o = withDelete(o, "devices", "x");
    expect(applyOverlay(SAMPLE, o).devices.some((x) => x.id === "x")).toBe(false);
  });
  it("keeps conferences in date order and ignores bad stored data", () => {
    const o = withUpsert(emptyOverlay(), "conferences", { ...SAMPLE.conferences[0], id: "early", start: "2020-01-01", end: "2020-01-02" } as never);
    expect(applyOverlay(SAMPLE, o).conferences[0].id).toBe("early");
    expect(parseOverlay("{not json")).toEqual(emptyOverlay());
    expect(parseOverlay(null)).toEqual(emptyOverlay());
  });
});

describe("form guardrails", () => {
  it("flags text that looks like patient details", () => {
    expect(phiFlag("call 416 555 0199")).toBe("a phone number");
    expect(phiFlag("parent@example.com")).toBe("an email address");
    expect(phiFlag("DOB 2015-03-02")).toBe("a date of birth");
    expect(phiFlag("diagnosed with spastic diplegia")).toBe("health details");
    expect(phiFlag("walking speed improved")).toBe("walking or gait data");
    expect(phiFlag("Booth banner, 2 m")).toBe("");
  });
  it("requires fields and reference codes", () => {
    expect(validate("tasks", {}).title).toBe("Required");
    expect(validate("leads", { name: "Jane Smith", type: "Family (ref only)", stage: "New" }).name).toMatch(/reference code/);
    expect(validate("leads", { name: "Family ref F-0177", type: "Family (ref only)", stage: "New" })).toEqual({});
    expect(validate("consents", { ref: "Jane" }).ref).toMatch(/M-0142/);
    expect(validate("conferences", { kind: "Conference", short: "X", name: "X", start: "2027-01-02", end: "2027-01-01", city: "Denver, CO", status: "Planned" }).end).toBeTruthy();
    expect(validate("conferences", { kind: "Conference", short: "X", name: "X", start: "2027-01-01", end: "2027-01-02", city: "Denver, CO", status: "Planned", website: "http://x" }).website).toBeTruthy();
  });
  it("ignores fields hidden for this kind of event", () => {
    expect(validate("conferences", { kind: "Conference", short: "X", name: "X", start: "2027-01-01", end: "2027-01-02", city: "Denver, CO", status: "Planned", familyRef: "bad" })).toEqual({});
  });
});

describe("global search", () => {
  const items = searchIndex(SAMPLE, { "/leads": ["Sales & CRM", "Leads by stage"] });
  it("lists pages for an empty query", () => {
    expect(searchRun(items, "").map((x) => x.title)).toEqual(["Sales & CRM"]);
  });
  it("needs every word to match and groups results", () => {
    const r = searchRun(items, "apta booked");
    expect(r[0].group).toBe("Conferences & events");
    expect(r[0].title).toBe("APTA CSM");
    expect(searchRun(items, "greece").some((x) => x.title === "EACD")).toBe(true);
    expect(searchRun(items, "zzzz")).toEqual([]);
  });
  it("links records to their edit form", () => {
    const t = searchRun(items, SAMPLE.leads[0].name.split(" ")[0]).find((x) => x.group === "Leads")!;
    expect(t.edit).toEqual({ k: "leads", id: SAMPLE.leads[0].id });
  });
});
