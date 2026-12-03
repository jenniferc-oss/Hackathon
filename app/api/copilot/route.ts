import Anthropic from "@anthropic-ai/sdk";
import { aiGate, aiStatus } from "@/lib/server/ai-access";
import { COPILOT_SYSTEM, COPILOT_TOOLS, questionBlock, toolAction, type CopilotAction, type Snapshot } from "@/lib/domain/copilot";
import { asDept } from "@/lib/domain/departments";

export const dynamic = "force-dynamic";

const MAX_BODY = 600_000;
const MAX_ROUNDS = 6;

export function GET() {
  return Response.json({ status: aiStatus() });
}

interface Turn { role: "user" | "assistant"; content: string }

/**
 * One Copilot question. The browser sends the recent chat (text only) and a snapshot of what it shows;
 * tool calls are checked against that snapshot and returned as actions for the browser to apply.
 * Nothing is stored here.
 */
export async function POST(req: Request) {
  const blocked = aiGate(req);
  if (blocked) return blocked;
  const raw = await req.text();
  if (raw.length > MAX_BODY) return Response.json({ error: "Too much data to send. Try a new chat." }, { status: 413 });
  let body: { history?: Turn[]; question?: string; snapshot?: Snapshot; dept?: string };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const q = String(body.question ?? "").trim().slice(0, 2000);
  const snap = body.snapshot;
  if (!q || !snap || !Array.isArray(snap.conferences)) return Response.json({ error: "Bad request" }, { status: 400 });
  const why = questionBlock(q);
  if (why) return Response.json({ error: why }, { status: 422 });
  const dept = asDept(String(body.dept ?? ""));

  const history: Anthropic.Beta.BetaMessageParam[] = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (history.length && history[0].role !== "user") history.shift();
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...history,
    { role: "user", content: `${dept ? `The user works in the ${dept} team: lead with that team’s items, but answer about anything asked.\n\n` : ""}DATA:\n${JSON.stringify(snap)}\n\nQUESTION: ${q}` },
  ];

  const client = new Anthropic();
  const actions: CopilotAction[] = [];
  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const res = await client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 8000,
        output_config: { effort: "low" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: COPILOT_SYSTEM,
        tools: COPILOT_TOOLS,
        messages,
      });
      if (res.stop_reason === "refusal") return Response.json({ text: "Sorry, I can’t help with that one.", actions });
      const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
      const uses = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (res.stop_reason !== "tool_use" || !uses.length) return Response.json({ text: text || "Done.", actions });
      messages.push({ role: "assistant", content: res.content as Anthropic.Beta.BetaContentBlockParam[] });
      messages.push({
        role: "user",
        content: uses.map((u) => {
          try {
            const a = toolAction(u.name, (u.input ?? {}) as Record<string, unknown>, snap, dept);
            actions.push(a);
            return { type: "tool_result" as const, tool_use_id: u.id, content: JSON.stringify({ ok: true, done: a.label }) };
          } catch (e) {
            return { type: "tool_result" as const, tool_use_id: u.id, content: e instanceof Error ? e.message : "Failed", is_error: true };
          }
        }),
      });
    }
    return Response.json({ text: "I stopped there. Ask again if something is missing.", actions });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Busy right now. Try again in a minute." }, { status: 429 });
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "Copilot isn’t set up correctly on the server." }, { status: 500 });
    return Response.json({ error: "Sorry, I couldn’t answer that just now." }, { status: 502 });
  }
}
