import { z } from "zod";
import { readMessage, type ChatClient } from "./read.ts";
import type { Reading } from "./schema.ts";
import { verifyQuotes } from "./quotes.ts";
import { gatherEvidence, type EvidenceResult } from "./evidence/index.ts";
import { checkDomains, collectDomains, type FetchLike } from "./evidence/domain.ts";
import type { DfpiEntry } from "./evidence/dfpi.ts";
import { decide, type Verdict, type VerdictRule } from "./verdict.ts";
import { getTracker } from "./scripts.ts";
import { actionsFor, getDict, reasonText, verdictText, type Lang, LANGS } from "./i18n.ts";

/**
 * The full check pipeline, kept out of the route file so it can be unit-tested
 * with a fake model client and fake fetch. Never logs or stores the pasted text.
 */

export const MAX_TEXT_LENGTH = 8000;

export const CheckRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message text is required")
    .max(MAX_TEXT_LENGTH, `Message is too long (max ${MAX_TEXT_LENGTH} characters)`),
  lang: z.enum(LANGS).optional().default("en"),
});

export type CheckDeps = {
  client?: ChatClient;
  apiKey?: string;
  model?: string;
  fetch?: FetchLike;
  now?: () => Date;
  dfpiSnapshot?: DfpiEntry[];
};

export type CheckResponse = {
  verdict: {
    level: Verdict["level"];
    title: string;
    explanation: string;
    reasons: { rule: VerdictRule; text: string; detail: string }[];
    partial: boolean;
  };
  verified_flags: { quote: string; why: string }[];
  dropped_quotes: number;
  evidence: EvidenceResult[];
  tracker: {
    scam_type: string;
    name: string;
    currentIndex: number;
    stages: { id: string; label: string; next: string }[];
  } | null;
  actions: string[];
  lang: Lang;
  timings: {
    reading_ms: number | null;
    evidence_ms: number;
    extra_domains_ms: number;
    total_ms: number;
  };
};

export type CheckOutcome =
  | { status: 200; body: CheckResponse }
  | { status: 400; body: { error: string } };

const EMPTY_READING: Reading = {
  scam_type: "none",
  stage: null,
  red_flags: [],
  money_requested: null,
  payment_method: "none",
  urls: [],
  phones: [],
};

export async function runCheck(rawBody: unknown, deps: CheckDeps = {}): Promise<CheckOutcome> {
  const parsed = CheckRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      status: 400,
      body: {
        error: `${issue?.path?.join(".") || "body"}: ${issue?.message ?? "invalid request"} (send { text, lang? } with lang one of ${LANGS.join(", ")})`,
      },
    };
  }
  const { text, lang } = parsed.data;
  const started = Date.now();

  // 1. Model reading and evidence checks on the raw text run in parallel.
  const evidencePromise = gatherEvidence(
    text,
    { urls: [] },
    { fetch: deps.fetch, now: deps.now, dfpiSnapshot: deps.dfpiSnapshot },
  );
  const readPromise = readMessage(text, {
    client: deps.client,
    apiKey: deps.apiKey,
    model: deps.model,
    lang,
  });
  const [readResult, evidenceResult] = await Promise.all([readPromise, evidencePromise]);

  const partial = !readResult.ok;
  const reading: Reading = readResult.ok ? readResult.reading : EMPTY_READING;

  // 2. Verify quotes word for word; drop any that aren't in the input.
  const { kept, dropped } = verifyQuotes(text, reading.red_flags);
  const verifiedReading: Reading = { ...reading, red_flags: kept };

  // 3. If the model found domains the raw-text regex missed, check those too.
  const evidence: EvidenceResult[] = [...evidenceResult.results];
  const known = new Set(collectDomains(text, []));
  const extraDomains = collectDomains("", reading.urls).filter((d) => !known.has(d));
  let extraDomainsMs = 0;
  if (extraDomains.length > 0) {
    const t0 = Date.now();
    const extraResults = await checkDomains(extraDomains, { fetch: deps.fetch, now: deps.now });
    extraDomainsMs = Date.now() - t0;
    evidence.push(...extraResults);
  }

  // 4. Code decides the verdict.
  const verdict = decide(verifiedReading, evidence, { partial });

  // 5. Localize tracker + actions.
  const trackerRaw = getTracker(reading.scam_type, reading.stage);
  const dict = getDict(lang);
  const tracker = trackerRaw
    ? {
        scam_type: trackerRaw.scam_type,
        name: dict.scriptNames[trackerRaw.scam_type] ?? trackerRaw.name,
        currentIndex: trackerRaw.currentIndex,
        stages: trackerRaw.stages.map((s) => ({
          id: s.id,
          label: dict.trackerStages[s.id]?.label ?? s.label,
          next: dict.trackerStages[s.id]?.next ?? s.next,
        })),
      }
    : null;

  const vText = verdictText(lang, verdict.level);
  const totalMs = Date.now() - started;

  return {
    status: 200,
    body: {
      verdict: {
        level: verdict.level,
        title: vText.title,
        explanation: vText.explanation,
        reasons: verdict.reasons.map((r) => ({
          rule: r.rule,
          text: reasonText(lang, r.rule),
          detail: r.detail,
        })),
        partial: verdict.partial,
      },
      verified_flags: kept,
      dropped_quotes: dropped.length,
      evidence,
      tracker,
      actions: actionsFor(lang, verdict.level),
      lang,
      timings: {
        reading_ms: readResult.ok ? readResult.ms : null,
        evidence_ms: evidenceResult.ms,
        extra_domains_ms: extraDomainsMs,
        total_ms: totalMs,
      },
    },
  };
}
