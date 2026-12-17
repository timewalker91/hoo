export type EvidenceStatus = "flag" | "ok" | "unknown";

/**
 * One piece of evidence about a message. "flag" raises concern, "ok" means an
 * outside check came back clean, "unknown" means we couldn't verify — which is
 * never a flag on its own.
 */
export type EvidenceResult = {
  /** Which check produced this, e.g. "domain_age:example.com" or "pattern:gift_card". */
  check: string;
  status: EvidenceStatus;
  /** What was found, including the exact matched substring from the input where relevant. */
  detail: string;
  /** Where the evidence comes from, shown to the user. */
  source: string;
  ms: number;
  /** For pattern hits: the exact substring matched in the input (used for highlighting). */
  matched?: string;
};
