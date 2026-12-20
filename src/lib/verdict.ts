import type { Reading } from "./schema.ts";
import type { EvidenceResult } from "./evidence/types.ts";

/**
 * Fixed, unit-tested rules produce the verdict. The model never decides it.
 * The best result is "no_signs": "No scam signs found. If unsure, call your bank."
 *
 * Principle: the model's reading can raise concern ("careful"), but only a
 * signal checked in code can raise "high risk": a high-risk pattern, a newly
 * registered domain (with a scam type), or the model's verified red flags
 * together with a code-checked ask to pay or to give login/card details.
 * A DFPI tracker match gives "reported".
 */

export const VERDICT_LEVELS = ["reported", "high_risk", "careful", "no_signs"] as const;
export type VerdictLevel = (typeof VERDICT_LEVELS)[number];

/** Pattern hits strong enough to mean high risk on their own. */
export const HIGH_RISK_PATTERNS = [
  "gift_card",
  "crypto_atm_qr",
  "wire_transfer",
  "withdrawal_fee",
  "safe_account",
  "remote_access_app",
  "code_request",
] as const;

/** Pattern hits that only raise the verdict to "careful" on their own. */
export const SOFT_PATTERNS = ["dont_tell_others", "tight_deadline"] as const;

/**
 * Pattern hits that never change the verdict on their own, but turn two or
 * more verified model red flags into "high risk".
 */
export const CORROBORATING_PATTERNS = ["pay_or_login_ask", "authority_claim"] as const;

export const VERDICT_RULES = [
  "dfpi_match",
  "pattern:gift_card",
  "pattern:crypto_atm_qr",
  "pattern:wire_transfer",
  "pattern:withdrawal_fee",
  "pattern:safe_account",
  "pattern:remote_access_app",
  "pattern:code_request",
  "pattern:dont_tell_others",
  "pattern:tight_deadline",
  "pattern:pay_or_login_ask",
  "pattern:authority_claim",
  "authority_with_ask",
  "flags_with_ask",
  "failed_only_us_check",
  "call_guard_red_flag",
  "two_or_more_red_flags",
  "new_domain_with_scam_type",
  "email_sender_with_scam_type",
  "email:reply_to_mismatch",
  "email:free_mail_claims_org",
  "model_claim_only",
  "new_domain_only",
  "wrong_number_opener",
  "no_signs",
] as const;
export type VerdictRule = (typeof VERDICT_RULES)[number];

export type VerdictReason = {
  /** Which rule fired (used by the UI to explain the verdict). */
  rule: VerdictRule;
  /** Short factual detail from the evidence. */
  detail: string;
};

export type Verdict = {
  level: VerdictLevel;
  reasons: VerdictReason[];
  /** True when the model reading failed and the verdict rests on patterns + domains only. */
  partial: boolean;
};

export type DecideOptions = {
  partial?: boolean;
};

function patternRuleOf(e: EvidenceResult): string | null {
  return e.check.startsWith("pattern:") ? e.check.slice("pattern:".length) : null;
}

function isNewDomainFlag(e: EvidenceResult): boolean {
  return e.check.startsWith("domain_age:") && e.status === "flag";
}

/** Code-checked email sender flags (see email.ts). */
function isEmailFlag(e: EvidenceResult): boolean {
  return e.check.startsWith("email:") && e.status === "flag";
}

/**
 * The person asked something only the real one would know and the caller
 * couldn't answer or pushed back (only_us_check:failed). Their own judgement,
 * recorded in code — the model never raises this.
 */
function isOnlyUsFailed(e: EvidenceResult): boolean {
  return e.check === "only_us_check:failed" && e.status === "flag";
}

/**
 * Call Guard (12d): during a call the person tapped what the caller asked
 * for (money, a code, an app, secrecy, personal details). Their own report,
 * recorded in code — like failed_only_us_check, never raised by the model.
 */
function isCallGuardFlag(e: EvidenceResult): boolean {
  return e.check.startsWith("call_guard:") && e.status === "flag";
}

function isDfpiMatch(e: EvidenceResult): boolean {
  return e.check.startsWith("dfpi_tracker:") && e.status === "flag";
}

/**
 * Pure decision function. `reading` must already have its red_flags verified
 * by verifyQuotes (kept only). Evidence comes from gatherEvidence.
 */
export function decide(
  reading: Pick<Reading, "scam_type" | "stage" | "red_flags">,
  evidence: EvidenceResult[],
  opts: DecideOptions = {},
): Verdict {
  const partial = opts.partial ?? false;
  const reasons: VerdictReason[] = [];
  const add = (rule: VerdictRule, detail: string) => {
    if (!reasons.some((r) => r.rule === rule)) reasons.push({ rule, detail });
  };

  const hasScamType = reading.scam_type !== "none";
  const verifiedFlags = reading.red_flags.length;

  const dfpi = evidence.filter(isDfpiMatch);
  const highPatterns = evidence.filter((e) => {
    const p = patternRuleOf(e);
    return p !== null && (HIGH_RISK_PATTERNS as readonly string[]).includes(p);
  });
  const softPatterns = evidence.filter((e) => {
    const p = patternRuleOf(e);
    return p !== null && (SOFT_PATTERNS as readonly string[]).includes(p);
  });
  const asks = evidence.filter((e) => patternRuleOf(e) === "pay_or_login_ask");
  const authority = evidence.filter((e) => patternRuleOf(e) === "authority_claim");
  const newDomains = evidence.filter(isNewDomainFlag);
  const emailFlags = evidence.filter(isEmailFlag);
  const onlyUsFailed = evidence.filter(isOnlyUsFailed);
  const callGuard = evidence.filter(isCallGuardFlag);

  // 1. Reported scam: a DFPI snapshot match.
  if (dfpi.length > 0) {
    for (const e of dfpi) add("dfpi_match", e.detail);
    if (onlyUsFailed.length > 0) add("failed_only_us_check", onlyUsFailed[0].detail);
    for (const e of highPatterns) add(`pattern:${patternRuleOf(e)}` as VerdictRule, e.detail);
    if (hasScamType && verifiedFlags >= 2) {
      add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
    }
    return { level: "reported", reasons, partial };
  }

  // 2. High risk.
  // The person's own check: they asked something only the real one would
  // know, and the caller couldn't answer or pushed back. That counts as
  // evidence and raises high risk at once (code-side rule).
  if (onlyUsFailed.length > 0 || callGuard.length > 0) {
    if (onlyUsFailed.length > 0) add("failed_only_us_check", onlyUsFailed[0].detail);
    if (callGuard.length > 0) add("call_guard_red_flag", callGuard.map((e) => e.detail).join("; "));
    for (const e of highPatterns) add(`pattern:${patternRuleOf(e)}` as VerdictRule, e.detail);
    if (hasScamType && verifiedFlags >= 2) {
      add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
    }
    if (hasScamType && newDomains.length > 0) add("new_domain_with_scam_type", newDomains[0].detail);
    for (const e of emailFlags) add(e.check as VerdictRule, e.detail);
    return { level: "high_risk", reasons, partial };
  }
  if (highPatterns.length > 0) {
    for (const e of highPatterns) add(`pattern:${patternRuleOf(e)}` as VerdictRule, e.detail);
    if (hasScamType && verifiedFlags >= 2) {
      add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
    }
    if (hasScamType && newDomains.length > 0) {
      add("new_domain_with_scam_type", newDomains[0].detail);
    }
    for (const e of emailFlags) add(e.check as VerdictRule, e.detail);
    return { level: "high_risk", reasons, partial };
  }
  // Police, embassies and immigration never ask for money or login details
  // by phone or text: both parts are checked in code.
  if (authority.length > 0 && asks.length > 0) {
    add(
      "authority_with_ask",
      `Claims "${authority[0].matched ?? ""}" and asks: "${asks[0].matched ?? ""}"`,
    );
    add("pattern:authority_claim", authority[0].detail);
    for (const e of asks) add("pattern:pay_or_login_ask", e.detail);
    if (hasScamType && verifiedFlags >= 2) {
      add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
    }
    for (const e of emailFlags) add(e.check as VerdictRule, e.detail);
    return { level: "high_risk", reasons, partial };
  }
  if (hasScamType && verifiedFlags >= 2 && asks.length > 0) {
    add(
      "flags_with_ask",
      `${verifiedFlags} verified red flags, and the message asks: "${asks[0].matched ?? ""}"`,
    );
    for (const e of asks) add(`pattern:${patternRuleOf(e)}` as VerdictRule, e.detail);
    if (newDomains.length > 0) add("new_domain_with_scam_type", newDomains[0].detail);
    for (const e of emailFlags) add(e.check as VerdictRule, e.detail);
    return { level: "high_risk", reasons, partial };
  }
  if (hasScamType && newDomains.length > 0) {
    add("new_domain_with_scam_type", newDomains[0].detail);
    return { level: "high_risk", reasons, partial };
  }
  if (hasScamType && emailFlags.length > 0) {
    add("email_sender_with_scam_type", emailFlags[0].detail);
    for (const e of emailFlags) add(e.check as VerdictRule, e.detail);
    return { level: "high_risk", reasons, partial };
  }

  // 3. Be careful.
  const isWrongNumberOpener =
    reading.scam_type === "pig_butchering" && reading.stage === "wrong_number_opener";

  if (isWrongNumberOpener) {
    add("wrong_number_opener", "Pig-butchering wrong-number opener");
  }
  if (softPatterns.length > 0) {
    for (const e of softPatterns) add(`pattern:${patternRuleOf(e)}` as VerdictRule, e.detail);
  }
  if (hasScamType && verifiedFlags >= 2) {
    // Model-judged flags (quotes verified) without a code-checked signal:
    // concern, not high risk.
    add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
  } else if (hasScamType) {
    // The model's claim alone can never go higher than "careful".
    add(
      "model_claim_only",
      `${reading.scam_type}${reading.stage ? ` (${reading.stage})` : ""}, ${verifiedFlags} verified red flag${verifiedFlags === 1 ? "" : "s"}`,
    );
  }
  if (newDomains.length > 0) {
    add("new_domain_only", newDomains[0].detail);
  }
  for (const e of emailFlags) add(e.check as VerdictRule, e.detail);
  if (reasons.length > 0) {
    return { level: "careful", reasons, partial };
  }

  // 4. No scam signs found.
  add("no_signs", "No rule fired");
  return { level: "no_signs", reasons, partial };
}
