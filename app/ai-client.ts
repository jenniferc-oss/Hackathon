"use client";
/** Browser side of the Claude-backed routes: remembers the team passcode on this device and sends it. */
const KEY = "ccc-site-passcode";

export function getPasscode(): string {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}
export function setPasscode(v: string) {
  try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* storage blocked: ask again next time */ }
}

export async function aiPost<T = Record<string, unknown>>(url: string, body: unknown): Promise<{ status: number; json: T & { error?: string } }> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-site-passcode": getPasscode() }, body: JSON.stringify(body) });
  const json = await r.json().catch(() => ({ error: "Something went wrong." }));
  return { status: r.status, json };
}

/** Plain-language text for the gate's refusals, or "" if the error is something else. */
export function gateMessage(error?: string, what = "Copilot"): string {
  if (error === "not_configured") return `${what} is switched off: it needs a Claude API key set on the server.`;
  if (error === "no_passcode_set") return `${what} is switched off until a team passcode is set on the server.`;
  return "";
}
