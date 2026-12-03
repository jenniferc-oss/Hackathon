import { describe, expect, it } from "vitest";
import { cardErrors, cardToRecords, parseCardReply, EMPTY_CARD } from "@/lib/domain/card";
import type { Conference } from "@/lib/domain/types";

const conf = { id: "x", short: "X 2027", end: "2027-03-10" } as Conference;

describe("business card scan", () => {
  it("parses the JSON in a reply and defaults an unknown type", () => {
    const r = parseCardReply('Here: {"name":"Sam Lee","organization":"Kids Rehab","type":"Family (ref only)"}');
    expect(r).toEqual({ fields: { ...EMPTY_CARD, name: "Sam Lee", organization: "Kids Rehab", type: "Clinician" } });
  });
  it("passes an error reply through", () => {
    expect(parseCardReply('{"error":"Not a business card"}')).toEqual({ error: "Not a business card" });
    expect(parseCardReply("nothing")).toEqual({ error: "Could not read the card" });
  });
  it("builds a lead and a contact without contact details", () => {
    const f = { ...EMPTY_CARD, name: "Sam Lee", title: "PT", organization: "Kids Rehab", email: "s@k.org", phone: "555 123 4567", type: "Distributor" };
    const { lead, contact } = cardToRecords(f, conf, "Bayne", "2027-01-01");
    expect(lead).toEqual({ name: "Sam Lee — Kids Rehab", type: "Distributor", stage: "New", next: "2027-03-12", conferenceId: "x", owner: "Bayne" });
    expect(contact).toEqual({ name: "Sam Lee", strength: "New", next: "2027-03-12", category: "Distributor", conferenceId: "x", role: "PT", org: "Kids Rehab" });
    expect(JSON.stringify({ lead, contact })).not.toMatch(/s@k\.org|555/);
  });
  it("follows up two days from today after a past event", () => {
    expect(cardToRecords({ ...EMPTY_CARD, name: "A" }, conf, "", "2027-04-01").lead.next).toBe("2027-04-03");
  });
  it("blocks PHI-looking text in saved fields", () => {
    expect(cardErrors({ ...EMPTY_CARD, name: "" }).name).toBe("Required");
    expect(cardErrors({ ...EMPTY_CARD, name: "A", title: "diagnosed with CP" }).title).toMatch(/health details/);
  });
});
