import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Gate for the Claude-backed routes (Copilot, card reading). They stay off unless BOTH
 * ANTHROPIC_API_KEY and SITE_PASSCODE are set, and each request must carry the passcode.
 * A per-visitor rate limit caps spend if the passcode leaks. The limit is kept in memory,
 * so each server instance counts separately: it is a brake, not an exact quota.
 */
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

export function rateLimitPer10Min(): number {
  const n = Number(process.env.AI_RATE_LIMIT);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Returns a Response to send back if the request may not use Claude, or null if it may. */
export function aiGate(req: Request): Response | null {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "not_configured" }, { status: 501 });
  const pass = process.env.SITE_PASSCODE;
  if (!pass) return Response.json({ error: "no_passcode_set" }, { status: 501 });
  const given = req.headers.get("x-site-passcode") ?? "";
  if (!given || !timingSafeEqual(digest(given), digest(pass))) return Response.json({ error: "passcode" }, { status: 401 });

  const who = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "anon";
  const now = Date.now();
  const recent = (hits.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= rateLimitPer10Min()) {
    hits.set(who, recent);
    return Response.json({ error: "Busy right now. Try again in a few minutes." }, { status: 429 });
  }
  recent.push(now);
  hits.set(who, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return null;
}

/** For the UI: whether Claude features are switched on, without revealing anything else. */
export function aiStatus(): "on" | "not_configured" | "no_passcode_set" {
  if (!process.env.ANTHROPIC_API_KEY) return "not_configured";
  if (!process.env.SITE_PASSCODE) return "no_passcode_set";
  return "on";
}
