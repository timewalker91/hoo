import { NextResponse } from "next/server";
import { z } from "zod";
import { getDict, isLang, LANGS } from "../../../src/lib/i18n.ts";
import { LIVE_AI_MAX_CHARS } from "../../../src/lib/live-ai.ts";
import { readLiveTranscript } from "../../../src/lib/listen-read.ts";
import { clientIp, getListenLimiter, liveModelOff } from "../../../src/lib/rate-limit.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

const BodySchema = z.object({
  transcript: z.string().trim().min(1).max(LIVE_AI_MAX_CHARS),
  lang: z.enum(LANGS).optional().default("en"),
  /** The "ask something only the real one would know" card is up: judge dodged_question. */
  asked_only_us: z.boolean().optional().default(false),
});

/**
 * POST /api/listen  { transcript, lang? }
 * Live AI during "Listen to a call": reads the latest part of the call
 * transcript with the same model pipeline as a check (temperature 0, quotes
 * verified word for word) and returns only the model's reading. The page
 * shows it as an amber note; red "hang up" banners come from code patterns,
 * never from here. Nothing is logged or stored.
 *
 * Limits: at most 1 request per 10 s and 60 per hour per IP, and each request
 * counts toward the same daily cap as /api/check. LIVE_MODEL=off disables it.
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
    return NextResponse.json({ error: "transcript: required, 1 to 4000 characters" }, { status: 400 });
  }

  const ui = getDict(lang).ui;
  if (liveModelOff()) {
    return NextResponse.json({ error: ui.listenError, code: "model_off" }, { status: 503 });
  }

  const decision = getListenLimiter().take(clientIp(request.headers));
  if (!decision.ok) {
    return NextResponse.json(
      { error: ui.errorRateLimited, code: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(decision.retryAfterSec) } },
    );
  }

  const outcome = await readLiveTranscript(parsed.data.transcript, parsed.data.lang, {
    askedOnlyUs: parsed.data.asked_only_us,
  });
  return NextResponse.json(outcome.body, { status: outcome.status });
}
