import type { Reading } from "./schema.ts";
import type { EvidenceResult } from "./evidence/types.ts";

/**
 * Fixed, unit-tested rules produce the verdict. The model never decides it.
 * The best result is "no_signs": "No scam signs found. If unsure, call your bank."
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
  "two_or_more_red_flags",
  "new_domain_with_scam_type",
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
  const newDomains = evidence.filter(isNewDomainFlag);

  // 1. Reported scam: a DFPI snapshot match.
  if (dfpi.length > 0) {
    for (const e of dfpi) add("dfpi_match", e.detail);
    for (const e of highPatterns) add(`pattern:${patternRuleOf(e)}` as VerdictRule, e.detail);
    if (hasScamType && verifiedFlags >= 2) {
      add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
    }
    return { level: "reported", reasons, partial };
  }

  // 2. High risk.
  if (highPatterns.length > 0) {
    for (const e of highPatterns) add(`pattern:${patternRuleOf(e)}` as VerdictRule, e.detail);
    if (hasScamType && verifiedFlags >= 2) {
      add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
    }
    if (hasScamType && newDomains.length > 0) {
      add("new_domain_with_scam_type", newDomains[0].detail);
    }
    return { level: "high_risk", reasons, partial };
  }
  if (hasScamType && verifiedFlags >= 2) {
    add("two_or_more_red_flags", `${verifiedFlags} verified red flags`);
    if (newDomains.length > 0) add("new_domain_with_scam_type", newDomains[0].detail);
    return { level: "high_risk", reasons, partial };
  }
  if (hasScamType && newDomains.length > 0) {
    add("new_domain_with_scam_type", newDomains[0].detail);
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
  if (hasScamType) {
    // The model's claim alone can never go higher than "careful".
    add(
      "model_claim_only",
      `${reading.scam_type}${reading.stage ? ` (${reading.stage})` : ""}, ${verifiedFlags} verified red flag${verifiedFlags === 1 ? "" : "s"}`,
    );
  }
  if (newDomains.length > 0) {
    add("new_domain_only", newDomains[0].detail);
  }
  if (reasons.length > 0) {
    return { level: "careful", reasons, partial };
  }

  // 4. No scam signs found.
  add("no_signs", "No rule fired");
  return { level: "no_signs", reasons, partial };
}
