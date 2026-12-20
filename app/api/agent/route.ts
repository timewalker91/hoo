import { NextResponse } from "next/server";
import { z } from "zod";
import { getDict, isLang, LANGS } from "../../../src/lib/i18n.ts";
import { AgentTurnSchema, MAX_AGENT_TURNS, runAgentTurn } from "../../../src/lib/agent.ts";
import { clientIp, getAgentLimiter, liveModelOff } from "../../../src/lib/rate-limit.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

const BodySchema = z.object({
  turns: z.array(AgentTurnSchema).min(1).max(MAX_AGENT_TURNS),
  lang: z.enum(LANGS).optional().default("en"),
});

/**
 * POST /api/agent  { turns: [{ role: "user" | "agent", text }], lang? }
 * One turn of "Talk to Second Look" (see src/lib/agent.ts). Returns
 * { context, say, account_complete, kind, account, model, ms }. The agent
 * never gives a verdict; /api/check does that from the account.
 * Limits: 30 turns per 10 min per IP, counting toward the daily cap.
 * LIVE_MODEL=off disables it (503 model_off → the page uses the text path).
 * Nothing is logged or stored.
 */
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const rawLang = (raw as { lang?: unknown } | null)?.lang;
  const lang = typeof rawLang === "string" && isLang(rawLang) ? rawLang : "en";
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "turns: 1 to 24 turns of { role, text }" }, { status: 400 });
  }
  const ui = getDict(lang).ui;
  if (liveModelOff()) {
    return NextResponse.json({ error: ui.agentOff, code: "model_off" }, { status: 503 });
  }
  const decision = getAgentLimiter().take(clientIp(request.headers));
  if (!decision.ok) {
    return NextResponse.json(
      { error: ui.errorRateLimited, code: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(decision.retryAfterSec) } },
    );
  }
  const result = await runAgentTurn(parsed.data.turns, parsed.data.lang);
  if (!result.ok) {
    const status = result.error.kind === "missing_key" ? 503 : 502;
    return NextResponse.json({ error: ui.agentError, code: result.error.kind }, { status });
  }
  return NextResponse.json({ ...result.reply, model: result.model ?? null, ms: result.ms }, { status: 200 });
}
