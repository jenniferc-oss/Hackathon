import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { dataSource, writesEnabled, writesOffReason } from "@/lib/data";

afterEach(() => vi.unstubAllEnvs());

describe("Airtable env flags", () => {
  it("accepts common ways of writing the flags", () => {
    for (const [src, w] of [["airtable", "1"], [" Airtable ", "true"], ['"airtable"', "'1'"], ["AIRTABLE", "Yes "]]) {
      vi.stubEnv("DATA_SOURCE", src);
      vi.stubEnv("AIRTABLE_WRITES", w);
      expect(dataSource(), src).toBe("airtable");
      expect(writesEnabled(), w).toBe(true);
      expect(writesOffReason()).toBe("");
    }
  });
  it("says which setting is missing", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("DATA_SOURCE", "airtable");
    vi.stubEnv("AIRTABLE_WRITES", "");
    expect(writesOffReason()).toBe("AIRTABLE_WRITES is not set for this production deployment. Set it to 1 and redeploy.");
    vi.stubEnv("AIRTABLE_WRITES", "no");
    expect(writesOffReason()).toContain('AIRTABLE_WRITES is "no"');
    vi.stubEnv("DATA_SOURCE", "sample");
    expect(writesOffReason()).toContain("DATA_SOURCE");
  });
});
