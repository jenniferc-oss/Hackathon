import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { aiGate, aiStatus } from "@/lib/server/ai-access";

const req = (pass?: string, ip = "1.1.1.1") => new Request("http://x/api/copilot", { method: "POST", headers: { ...(pass ? { "x-site-passcode": pass } : {}), "x-forwarded-for": ip } });

describe("ai gate", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("stays off without a key, and without a passcode setting", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(aiStatus()).toBe("not_configured");
    expect((await aiGate(req("x"))!.json()).error).toBe("not_configured");
    vi.stubEnv("ANTHROPIC_API_KEY", "k");
    vi.stubEnv("SITE_PASSCODE", "");
    expect((await aiGate(req("x"))!.json()).error).toBe("no_passcode_set");
  });
  it("needs the right passcode, then rate limits", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "k");
    vi.stubEnv("SITE_PASSCODE", "team-pass");
    vi.stubEnv("AI_RATE_LIMIT", "2");
    expect(aiGate(req())!.status).toBe(401);
    expect(aiGate(req("wrong"))!.status).toBe(401);
    expect(aiGate(req("team-pass", "9.9.9.9"))).toBeNull();
    expect(aiGate(req("team-pass", "9.9.9.9"))).toBeNull();
    expect(aiGate(req("team-pass", "9.9.9.9"))!.status).toBe(429);
    expect(aiGate(req("team-pass", "8.8.8.8"))).toBeNull();
  });
});
