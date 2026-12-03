import Anthropic from "@anthropic-ai/sdk";
import { CARD_PROMPT, parseCardReply } from "@/lib/domain/card";
import { aiGate } from "@/lib/server/ai-access";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4_000_000;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Reads one business-card photo with Claude and returns the fields. The photo is not stored or logged.
 * Needs ANTHROPIC_API_KEY and SITE_PASSCODE on the server; without them the dialog falls back to typing the card in.
 */
export async function POST(req: Request) {
  const blocked = aiGate(req);
  if (blocked) return blocked;
  let body: { image?: unknown; mediaType?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const image = typeof body.image === "string" ? body.image : "";
  const mediaType = typeof body.mediaType === "string" && TYPES.has(body.mediaType) ? body.mediaType : "image/jpeg";
  if (!image || image.length > (MAX_BYTES * 4) / 3) return Response.json({ error: "Choose a photo under 4 MB" }, { status: 400 });

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType as "image/jpeg", data: image } },
            { type: "text", text: CARD_PROMPT },
          ],
        },
      ],
    });
    if (res.stop_reason === "refusal") return Response.json({ error: "That photo couldn’t be read. Use a business card only." }, { status: 422 });
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return Response.json(parseCardReply(text));
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Busy right now. Try again in a minute." }, { status: 429 });
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "Card reading isn’t set up correctly on the server." }, { status: 500 });
    return Response.json({ error: "Couldn’t read that photo. Try a sharper, well-lit picture." }, { status: 502 });
  }
}
