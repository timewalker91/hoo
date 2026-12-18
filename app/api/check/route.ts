import { NextResponse } from "next/server";
import { runCheck } from "../../../src/lib/check-flow.ts";
import { getDict, isLang } from "../../../src/lib/i18n.ts";
import { clientIp, getCheckLimiter, liveModelOff } from "../../../src/lib/rate-limit.ts";

export const runtime = "nodejs";
// A screenshot check is two model calls (vision, then reading). 60 s leaves
// plenty of room and stays under the Vercel Hobby maximum of 300 s
// (vercel.com/docs/functions/configuring-functions/duration, updated 2026-12-16).
export const maxDuration = 60;

/**
 * POST /api/check  { text | image | call | transcript, mode?, lang? }
 * Reads the message with Fireworks, verifies quotes, gathers evidence, and
 * returns the verdict from fixed rules. Nothing is logged or stored.
 * Usage limit: per IP + daily cap (see rate-limit.ts). LIVE_MODEL=off turns
 * every model call off (code checks only).
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const rawLang = (body as { lang?: unknown } | null)?.lang;
  const lang = typeof rawLang === "string" && isLang(rawLang) ? rawLang : "en";

  const decision = getCheckLimiter().take(clientIp(request.headers));
  if (!decision.ok) {
    return NextResponse.json(
      { error: getDict(lang).ui.errorRateLimited, code: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(decision.retryAfterSec) } },
    );
  }

  const outcome = await runCheck(body, { modelOff: liveModelOff() });
  return NextResponse.json(outcome.body, { status: outcome.status });
}
