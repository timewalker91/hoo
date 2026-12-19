import { getDict, type Lang } from "./i18n.ts";
import { findQuoteRange } from "./highlight.ts";
import type { ClaimedIdentity } from "./schema.ts";

/**
 * Live AI during "Listen to a call": every so often, the last few thousand
 * characters of the transcript go to /api/listen, which reads them with the
 * same model pipeline as a normal check. Its findings are shown as AMBER
 * notes only. Red "Stop. Hang up." banners come from the code patterns in
 * live-listen.ts, never from the model (the 6d principle).
 *
 * Everything here is pure so the timing gate, the stale-response rule and
 * the amber-vs-red split can be unit-tested without a browser or network.
 */

/** Wait at least this long after listening starts (and after each request). */
export const LIVE_AI_MIN_INTERVAL_MS = 15_000;
/** ...and only when at least this many new characters of final transcript exist. */
export const LIVE_AI_MIN_NEW_CHARS = 80;
/** Only the last this many characters are sent. */
export const LIVE_AI_MAX_CHARS = 4000;

export type LiveAiGate = {
  now: number;
  /** When the listener started, or when the last request was sent. */
  lastSentAt: number;
  /** Length of the final transcript now. */
  finalLength: number;
  /** Length of the final transcript when the last request was sent. */
  lastSentLength: number;
  inFlight: boolean;
  listening: boolean;
};

/** Should a /api/listen request go out now? */
export function canSendLiveAi(g: LiveAiGate): boolean {
  if (!g.listening || g.inFlight) return false;
  if (g.finalLength - g.lastSentLength < LIVE_AI_MIN_NEW_CHARS) return false;
  return g.now - g.lastSentAt >= LIVE_AI_MIN_INTERVAL_MS;
}

/** The slice of transcript to send: the most recent words, capped. */
export function tailForLiveAi(text: string): string {
  return text.length <= LIVE_AI_MAX_CHARS ? text : text.slice(text.length - LIVE_AI_MAX_CHARS);
}

/**
 * Accept a response only if listening is still on and no newer request has
 * replaced this one. Anything else is stale and dropped.
 */
export function isFreshResponse(r: { seq: number; latestSeq: number; listening: boolean }): boolean {
  return r.listening && r.seq === r.latestSeq;
}

/** What /api/listen returns (see app/api/listen/route.ts). */
export type ListenAiResponse = {
  scam_type: string;
  stage: string | null;
  /** Verified word for word against the transcript. */
  flags: { quote: string; why: string }[];
  /** 10a/10c: who the caller claims to be (verified quote), and whether they dodged the question. */
  claimed_identity?: ClaimedIdentity;
  identity_quote?: string | null;
  dodged_question?: boolean;
  dodge_quote?: string | null;
  model: string | null;
  reading_ms: number | null;
  total_ms: number;
};

export type ModelFindings = {
  scamType: string;
  /** Human-readable script name (localized), or the model's stage label. */
  name: string;
  quotes: { quote: string; why: string }[];
};

/**
 * Turn a /api/listen response into amber-note findings, or null when the
 * model saw nothing. Quotes are kept only if they still appear in the
 * current transcript (the transcript keeps growing while a request is out).
 */
export function extractModelFindings(
  body: ListenAiResponse | null,
  currentText: string,
  lang: Lang,
): ModelFindings | null {
  if (!body || typeof body.scam_type !== "string") return null;
  const dict = getDict(lang);
  const flags = Array.isArray(body.flags) ? body.flags : [];
  const quotes = flags.filter(
    (f) => f && typeof f.quote === "string" && findQuoteRange(currentText, f.quote) !== null,
  );
  const isNone = body.scam_type === "none";
  if (isNone && quotes.length === 0) return null;
  const stageLabel =
    typeof body.stage === "string" && body.stage.trim() ? body.stage.trim().replace(/_/g, " ") : null;
  const name = isNone
    ? dict.ui.liveModelOther
    : (dict.scriptNames[body.scam_type] ?? stageLabel ?? dict.ui.liveModelOther);
  return { scamType: body.scam_type, name, quotes };
}

/** The amber note's text, e.g. Possible grandparent scam: “I'm at the police station…” */
export function buildModelNote(findings: ModelFindings, lang: Lang): string {
  const ui = getDict(lang).ui;
  if (findings.quotes.length === 0) {
    return ui.liveModelNoteNoQuote.replace("{name}", findings.name);
  }
  const qs = findings.quotes
    .slice(0, 2)
    .map((q) => `\u201c${q.quote}\u201d`)
    .join(" ");
  return ui.liveModelNote.replace("{name}", findings.name).replace("{quotes}", qs);
}

/** Highlight ranges for the model's quotes in the transcript. */
export function modelQuoteRanges(
  text: string,
  findings: ModelFindings | null,
): { start: number; end: number }[] {
  if (!findings) return [];
  const out: { start: number; end: number }[] = [];
  for (const q of findings.quotes) {
    const r = findQuoteRange(text, q.quote);
    if (r) out.push(r);
  }
  out.sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && r.start < last.end) continue;
    merged.push(r);
  }
  return merged;
}
