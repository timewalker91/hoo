import type { EvidenceResult } from "./types.ts";

/**
 * Deterministic detectors on the raw text. They do not depend on the model, so
 * a manipulated or failed model reading can't hide these red flags.
 *
 * Each hit returns the exact matched substring from the input (so it is a
 * verified quote) and the rule name as the source.
 *
 * Negation guard: legitimate notices say things like "We will NEVER ask for
 * your PIN" or "We never ask for payment by gift card". A match is ignored
 * only when a negation governs an asking/accepting verb in the SAME sentence
 * before the match — not merely because "don't" or "never" appears nearby.
 * ("Don't worry, just buy the gift cards" and "Don't tell your bank. Go to
 * the Bitcoin ATM" must still flag.)
 */

const NEGATED_ASK_RE =
  /\b(never|will not|won'?t|do not|don'?t|would never)\s+(?:\w+\s+){0,3}(ask|asks|request|requests|require|requires|accept|accepts|contact|call|text|email|send)\b/i;

/** The text of the current sentence before `index` (stops at . ! ?). */
function sentenceBefore(text: string, index: number): string {
  const before = text.slice(Math.max(0, index - 120), index);
  const boundary = Math.max(
    before.lastIndexOf("."),
    before.lastIndexOf("!"),
    before.lastIndexOf("?"),
  );
  return before.slice(boundary + 1);
}

function negatedNear(text: string, index: number): boolean {
  return NEGATED_ASK_RE.test(sentenceBefore(text, index));
}

/** True only when "expires" directly precedes the match ("expires in 10 minutes"). */
function expiresNear(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 40), index);
  return /\bexpir\w*\s*$/i.test(before);
}

type Detector = {
  /** Rule name, also used as the evidence source. */
  rule: string;
  pattern: RegExp; // must have the g flag
  why: string;
  exempt?: (text: string, index: number) => boolean;
};

export const DETECTORS: Detector[] = [
  {
    rule: "gift_card",
    pattern: /\bgift\s*cards?\b/gi,
    why: "Gift cards are a favorite scam payment — once codes are shared, the money is gone.",
    exempt: negatedNear,
  },
  {
    rule: "crypto_atm_qr",
    pattern:
      /\b(?:bitcoin|btc|crypto|coin)\s*(?:atm|machine|kiosk)s?\b|\bqr\s*code\b[^.!?]{0,40}\b(?:deposit|atm|wallet|payment)\b|\b(?:scan|deposit)\b[^.!?]{0,40}\bqr\s*code\b/gi,
    why: "Bitcoin/crypto ATM or QR-code deposits send cash to a scammer and it can't be reversed.",
    exempt: negatedNear,
  },
  {
    rule: "wire_transfer",
    pattern:
      /\bwire\s+(?:transfer|money|funds|it|fee)\b|\bsend\b[^.!?]{0,30}\bby\s+wire\b/gi,
    why: "Wire transfers are hard to reverse and a common way scammers take money.",
    exempt: negatedNear,
  },
  {
    rule: "withdrawal_fee",
    pattern:
      /\b(?:withdraw(?:al)?|payout|cash\s*out)\b[^.!?]{0,80}?\b(?:fee|tax|deposit)\b|\b(?:fee|tax|deposit)\b[^.!?]{0,80}?\b(?:withdraw(?:al)?|payout|cash\s*out)\b/gi,
    why: "A fee or tax demanded before you can withdraw is a classic fake-fee scam — real investments never charge you to get your own money.",
  },
  {
    rule: "remote_access_app",
    pattern:
      /\b(?:anydesk|teamviewer|rustdesk|supremo|logmein|gotomypc|any\s+desk|team\s+viewer)\b|\bremote\s+(?:access|desktop|support|control)\b/gi,
    why: "Remote-access software lets someone else see and control your computer or bank account.",
  },
  {
    rule: "dont_tell_others",
    pattern:
      /\b(?:don'?t|do\s+not|never|not(?:\s+to)?)\s+tell\s+(?:your\s+|the\s+|my\s+)?(?:bank|family|mom|mum|dad|anyone|anybody|wife|husband|children|kids|son|daughter|parents|police)\b/gi,
    why: "Asking you to keep it secret from your bank or family is a way to stop someone catching the scam.",
  },
  {
    rule: "safe_account",
    pattern:
      /\bsafe\s+account\b|\bmove\s+(?:your\s+)?(?:money|funds)\b[^.!?]{0,40}?\b(?:to|into)\b/gi,
    why: "Banks never ask you to move money to a 'safe account' — that is a scammer's account.",
    exempt: negatedNear,
  },
  {
    rule: "code_request",
    pattern:
      /\b(?:send|reply\s+with|text|read|give|provide|enter|confirm|tell)\b[^.!?]{0,50}?\b(?:one[- ]time\s+code|verification\s+code|code|pin|otp|passcode)\b/gi,
    why: "Nobody legitimate asks you to send or read back a one-time code — it gives them access to your account.",
    exempt: negatedNear,
  },
  {
    // Corroborating only (see verdict.ts): on its own this never raises the
    // verdict — "can you send me $20 for pizza" is not a scam. It turns the
    // model's verified red flags into "high risk" only together with them.
    rule: "pay_or_login_ask",
    pattern:
      /\b(?:pay|send|wire|settle|help\s+(?:me\s+)?with)\b[^.!?\n]{0,40}?(?:\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:usd|usdt|dollars)\b|\b(?:fees?|tax(?:es)?|balance|money|funds|payment|toll|charges?|usdt|usdc|bitcoin|btc|ethereum|eth|crypto)\b)|\b(?:fee|charge|tax)\s+(?:is|are)\s+(?:required|due|needed)\b|\b(?:enter|confirm|verify|send|provide|update)\b[^.!?\n]{0,30}?\b(?:password|login|log-in|sign-in|card number|card details|ssn|social security number)\b/gi,
    why: "The message asks you to pay or send money, or to give login or card details.",
    exempt: negatedNear,
  },
  {
    rule: "tight_deadline",
    pattern: /\b(?:within|in)\s+\d+\s*(?:minutes?|mins?|hours?|hrs?)\b/gi,
    why: "A tight deadline is used to rush you into paying before you can check.",
    exempt: expiresNear,
  },
];

/** Run all pattern detectors on the raw text. Returns only hits (all status "flag"). */
export function detectPatterns(text: string): EvidenceResult[] {
  const results: EvidenceResult[] = [];
  const seen = new Set<string>();
  for (const detector of DETECTORS) {
    for (const match of text.matchAll(detector.pattern)) {
      const matched = match[0];
      const index = match.index ?? 0;
      if (detector.exempt?.(text, index)) continue;
      const key = `${detector.rule}:${matched.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        check: `pattern:${detector.rule}`,
        status: "flag",
        detail: `Matched "${matched}": ${detector.why}`,
        source: `Rule: ${detector.rule}`,
        ms: 0,
        matched,
      });
    }
  }
  return results;
}
