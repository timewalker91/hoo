import { z } from "zod";
import { readMessage, MISSING_KEY_MESSAGE, type ChatClient, type ReadResult } from "./read.ts";
import { detectImageKind, MAX_IMAGE_BYTES, transcribeImage } from "./vision.ts";
import type { Reading } from "./schema.ts";
import { verifyQuotes, verifyShortQuote } from "./quotes.ts";
import type { ClaimedIdentity } from "./schema.ts";
import { ONLY_US_FAILED_CHECK, ONLY_US_FAILED_DETAIL, ONLY_US_FAILED_SOURCE } from "./only-us.ts";
import { CALL_GUARD_REASONS, callGuardEvidence } from "./call-guard.ts";
import { gatherEvidence, type EvidenceResult } from "./evidence/index.ts";
import { checkDomains, collectDomains, type FetchLike } from "./evidence/domain.ts";
import type { DfpiEntry } from "./evidence/dfpi.ts";
import { CORROBORATING_PATTERNS, decide, type Verdict, type VerdictRule } from "./verdict.ts";
import { getTracker } from "./scripts.ts";
import { getDict, reasonText, verdictText, type Lang, LANGS } from "./i18n.ts";
import { emailChecks, parseEmail } from "./email.ts";
import { buildActions } from "./actions.ts";
import { LIVE_TRANSCRIPT_MAX, labelLiveTranscript } from "./live-listen.ts";
import {
  assembleCallRecap,
  CALL_FIELDS,
  hasAnyCallAnswer,
  MAX_CALL_FIELD_LENGTH,
  type CallAnswers,
} from "./call.ts";

/**
 * The full check pipeline, kept out of the route file so it can be unit-tested
 * with a fake model client and fake fetch. Never logs or stores the pasted text.
 */

export const MAX_TEXT_LENGTH = 8000;

/** Text-based input modes the API accepts (screenshots send `image`). */
export const INPUT_MODES = ["text", "email", "call", "call_transcript"] as const;
export type InputMode = (typeof INPUT_MODES)[number];

export type EmailSummary = {
  from_name: string | null;
  from_address: string | null;
  from_domain: string | null;
  reply_to_address: string | null;
  reply_to_domain: string | null;
  link_domains: string[];
};

export const CheckRequestSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, "Message text is required")
      .max(MAX_TEXT_LENGTH, `Message is too long (max ${MAX_TEXT_LENGTH} characters)`)
      .optional(),
    /** PNG or JPEG screenshot: base64 or a data: URL, max 5 MB decoded. */
    image: z.string().min(1).optional(),
    lang: z.enum(LANGS).optional().default("en"),
    /** How the message arrived. "email" parses From / Reply-To / links. */
    mode: z.enum(INPUT_MODES).optional().default("text"),
    /** Email mode only: an optional link copied out of the email. */
    link: z.string().trim().max(2000, "Link is too long").optional(),
    /**
     * The person asked something only the real one would know and tapped
     * "couldn't answer / pushed back". Recorded as the code-side verdict
     * reason failed_only_us_check (call and call_transcript modes).
     */
    only_us_failed: z.boolean().optional(),
    /**
     * Call Guard (12d): what the person tapped during a call — each becomes
     * code-side evidence call_guard:<reason> (verdict rule call_guard_red_flag).
     */
    call_guard: z.array(z.enum(CALL_GUARD_REASONS)).max(5).optional(),
    /** call_transcript mode: words written down live by the browser (Listen mode). */
    transcript: z
      .string()
      .trim()
      .max(LIVE_TRANSCRIPT_MAX, `Transcript is too long (max ${LIVE_TRANSCRIPT_MAX} characters)`)
      .optional(),
    /** Call mode only: the guided recap answers (each optional, at least one). */
    call: z
      .object(
        Object.fromEntries(
          CALL_FIELDS.map((f) => [f, z.string().max(MAX_CALL_FIELD_LENGTH).optional()]),
        ) as Record<(typeof CALL_FIELDS)[number], z.ZodOptional<z.ZodString>>,
      )
      .optional(),
  })
  .refine(
    (d) =>
      Boolean(d.text) ||
      Boolean(d.image) ||
      (d.mode === "call_transcript" && Boolean(d.transcript)) ||
      (d.mode === "call" && d.call !== undefined && hasAnyCallAnswer(d.call)),
    { message: "Send text, an image, or at least one answer about the call" },
  );

export type CheckDeps = {
  /** Text-reading model client (injectable for tests). */
  client?: ChatClient;
  /** Vision transcription client for screenshots (injectable for tests). */
  visionClient?: ChatClient;
  apiKey?: string;
  model?: string;
  visionModel?: string;
  fetch?: FetchLike;
  now?: () => Date;
  dfpiSnapshot?: DfpiEntry[];
  /**
   * Kill switch (LIVE_MODEL=off): no model calls at all. Text checks run on
   * the code checks only (partial mode); screenshots can't be read.
   */
  modelOff?: boolean;
};

export const MODEL_OFF_SCREENSHOT_MESSAGE =
  "Screenshots are paused right now. Paste the message text instead.";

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
  /**
   * Who the message claims to be from (10a). "none" unless the model named an
   * identity AND its quote was found word for word in the message.
   */
  claimed_identity: ClaimedIdentity;
  /** The verified words where they claim to be that, or null. */
  identity_quote: string | null;
  evidence: EvidenceResult[];
  tracker: {
    scam_type: string;
    name: string;
    currentIndex: number;
    stages: { id: string; label: string; next: string }[];
  } | null;
  actions: string[];
  lang: Lang;
  mode: InputMode;
  /** Email mode: what we parsed out of the headers and body. */
  email?: EmailSummary;
  /** Call mode: the combined recap text that was checked. */
  assembled_text?: string;
  /** Models that actually answered (the API's "model" field), via Fireworks Nexus. */
  models: { reading: string | null; vision?: string | null };
  /** Measured cost of the model calls in USD (usage.cost), null if not reported. */
  cost_usd: number | null;
  /** Present only when the input was a screenshot: the text the vision model read. */
  transcribed_text?: string;
  timings: {
    vision_ms?: number;
    reading_ms: number | null;
    evidence_ms: number;
    extra_domains_ms: number;
    total_ms: number;
  };
};

export type CheckOutcome =
  | { status: 200; body: CheckResponse }
  | { status: 400 | 413 | 502 | 503; body: { error: string } };

type DecodedImage =
  | { ok: true; dataUrl: string; kind: "png" | "jpeg" }
  | { ok: false; status: 400 | 413; error: string };

function decodeImage(image: string): DecodedImage {
  const match = image.match(/^data:(image\/[a-z0-9.+-]+);base64,(.*)$/is);
  const b64 = match ? match[2] : image;
  let buf: Buffer;
  try {
    buf = Buffer.from(b64.replace(/\s+/g, ""), "base64");
  } catch {
    return { ok: false, status: 400, error: "Image must be base64 PNG or JPEG" };
  }
  if (buf.length === 0) {
    return { ok: false, status: 400, error: "Image must be base64 PNG or JPEG" };
  }
  if (buf.length > MAX_IMAGE_BYTES) {
    return { ok: false, status: 413, error: "Image is too large (max 5 MB)" };
  }
  const kind = detectImageKind(buf);
  if (!kind) {
    return { ok: false, status: 400, error: "Image must be a PNG or JPEG" };
  }
  return { ok: true, dataUrl: `data:image/${kind};base64,${buf.toString("base64")}`, kind };
}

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
  const { lang, mode } = parsed.data;
  const started = Date.now();

  // 0. Screenshot input: transcribe it first (transcription only), then run
  //    the normal flow on the transcribed text.
  let text = parsed.data.text ?? "";
  let transcribedText: string | undefined;
  let visionMs: number | undefined;
  let visionModel: string | null | undefined;
  let visionCost: number | undefined;
  if (parsed.data.image) {
    if (deps.modelOff) return { status: 503, body: { error: MODEL_OFF_SCREENSHOT_MESSAGE } };
    const decoded = decodeImage(parsed.data.image);
    if (!decoded.ok) return { status: decoded.status, body: { error: decoded.error } };
    const transcribed = await transcribeImage(decoded.dataUrl, {
      client: deps.visionClient,
      apiKey: deps.apiKey,
      model: deps.visionModel,
    });
    if (!transcribed.ok) {
      if (transcribed.error.kind === "missing_key") {
        return { status: 503, body: { error: MISSING_KEY_MESSAGE } };
      }
      return { status: 502, body: { error: transcribed.error.message } };
    }
    text = transcribed.text;
    transcribedText = transcribed.text;
    visionMs = transcribed.ms;
    visionModel = transcribed.model ?? null;
    visionCost = transcribed.usage?.cost;
    if (text.length > MAX_TEXT_LENGTH) {
      return {
        status: 400,
        body: { error: `Transcribed message is too long (max ${MAX_TEXT_LENGTH} characters)` },
      };
    }
  }

  // 0a. Phone call the person had: either the structured recap answers or
  //     (11a) one free-text account from the compose box. Both get the "my
  //     own account of a call, from memory" header server-side; quotes are
  //     verified against that text.
  let assembledText: string | undefined;
  if (mode === "call" && !parsed.data.image) {
    if (parsed.data.call && hasAnyCallAnswer(parsed.data.call)) {
      assembledText = assembleCallRecap(parsed.data.call as CallAnswers, lang);
    } else if (parsed.data.text) {
      assembledText = `${getDict(lang).ui.recapHeader}\n${parsed.data.text}`;
    }
    if (assembledText !== undefined) {
      if (assembledText.length > MAX_TEXT_LENGTH) {
        return {
          status: 400,
          body: { error: `Call recap is too long (max ${MAX_TEXT_LENGTH} characters)` },
        };
      }
      text = assembledText;
    }
  }

  // 0a'. Live call transcript (Listen mode): labelled as written down by the
  //      browser, so mistakes in speech recognition are expected.
  if (mode === "call_transcript" && !parsed.data.image && parsed.data.transcript) {
    assembledText = labelLiveTranscript(lang, parsed.data.transcript);
    text = assembledText;
  }

  // 0b. Email: parse headers; a link copied out of the email joins the text
  //     so the model reads it and the domain checks see it.
  let email: EmailSummary | undefined;
  let emailEvidence: EvidenceResult[] = [];
  if (mode === "email" && !parsed.data.image) {
    const parsedEmail = parseEmail(text);
    const link = parsed.data.link?.trim();
    if (link) text = `${text}\n\nLink from the email: ${link}`;
    email = {
      from_name: parsedEmail.fromName,
      from_address: parsedEmail.fromAddress,
      from_domain: parsedEmail.fromDomain,
      reply_to_address: parsedEmail.replyToAddress,
      reply_to_domain: parsedEmail.replyToDomain,
      link_domains: [...new Set([...parsedEmail.linkDomains, ...(link ? collectDomains(link, []) : [])])],
    };
    emailEvidence = emailChecks(parsedEmail);
  }

  // 1. Model reading and evidence checks on the raw text run in parallel.
  const evidencePromise = gatherEvidence(
    text,
    { urls: [] },
    { fetch: deps.fetch, now: deps.now, dfpiSnapshot: deps.dfpiSnapshot },
  );
  const readPromise: Promise<ReadResult> = deps.modelOff
    ? Promise.resolve({
        ok: false,
        error: { kind: "missing_key", message: "Model turned off (LIVE_MODEL=off)" },
        attempts: 0,
      })
    : readMessage(text, {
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

  // 2b. The claimed identity counts only if its quote is really in the message.
  const claimedRaw = reading.claimed_identity ?? "none";
  const identityQuoteRaw = claimedRaw !== "none" ? verifyShortQuote(text, reading.identity_quote) : null;
  const claimedIdentity: ClaimedIdentity = claimedRaw !== "none" && identityQuoteRaw ? claimedRaw : "none";

  // 3. If the model found domains the raw-text regex missed, check those too.
  const onlyUsEvidence: EvidenceResult[] =
    parsed.data.only_us_failed && (mode === "call_transcript" || mode === "call")
      ? [
          {
            check: ONLY_US_FAILED_CHECK,
            status: "flag",
            detail: ONLY_US_FAILED_DETAIL,
            source: ONLY_US_FAILED_SOURCE,
            ms: 0,
          },
        ]
      : [];
  const guardEvidence: EvidenceResult[] =
    mode === "call" || mode === "call_transcript" ? callGuardEvidence(parsed.data.call_guard ?? []) : [];
  const evidence: EvidenceResult[] = [
    ...evidenceResult.results,
    ...emailEvidence,
    ...onlyUsEvidence,
    ...guardEvidence,
  ];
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
  // Corroborating-only hits (asks to pay / give login details) are shown only
  // when they actually raised the verdict; otherwise "send me $20 for pizza"
  // would get a red-pen note on a "no scam signs" result.
  const usedAsk = verdict.reasons.some(
    (r) => r.rule === "flags_with_ask" || r.rule === "authority_with_ask",
  );
  const shownEvidence = evidence.filter(
    (e) => usedAsk || !CORROBORATING_PATTERNS.some((p) => e.check === `pattern:${p}`),
  );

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
  const readCost = readResult.usage?.cost;
  const costUsd =
    readCost === undefined && visionCost === undefined
      ? null
      : (readCost ?? 0) + (visionCost ?? 0);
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
      claimed_identity: claimedIdentity,
      identity_quote: claimedIdentity !== "none" ? identityQuoteRaw : null,
      evidence: shownEvidence,
      tracker,
      // Tailored to who the message claims to be; phone calls start with the
      // two fixed caller-ID lines (see actions.ts).
      actions: buildActions({
        lang,
        level: verdict.level,
        scamType: reading.scam_type,
        text,
        isCall: mode === "call" || mode === "call_transcript",
      }),
      lang,
      mode,
      ...(email ? { email } : {}),
      ...(assembledText !== undefined ? { assembled_text: assembledText } : {}),
      models: {
        reading: readResult.ok ? (readResult.model ?? null) : null,
        ...(visionModel !== undefined ? { vision: visionModel } : {}),
      },
      cost_usd: costUsd,
      ...(transcribedText !== undefined ? { transcribed_text: transcribedText } : {}),
      timings: {
        ...(visionMs !== undefined ? { vision_ms: visionMs } : {}),
        reading_ms: readResult.ok ? readResult.ms : null,
        evidence_ms: evidenceResult.ms,
        extra_domains_ms: extraDomainsMs,
        total_ms: totalMs,
      },
    },
  };
}
