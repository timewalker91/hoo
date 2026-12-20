import { getDict, type Lang, type UiKey } from "./i18n.ts";
import type { EvidenceResult } from "./evidence/types.ts";

/**
 * Call Guard (12d): the tap screen for when the call is on this same phone
 * and the microphone is busy. The person taps what the caller is asking for.
 * Any tap shows the full-screen red alarm ("Hang up now") at once, with one
 * line of why per choice. The taps are recorded as code-side evidence
 * (call_guard:<reason>) so the verdict rule stays principled — the person's
 * own report, not the model's opinion.
 */
export const CALL_GUARD_REASONS = ["money", "code", "app", "secret", "details"] as const;
export type CallGuardReason = (typeof CALL_GUARD_REASONS)[number];

export const GUARD_LABEL_KEYS: Record<CallGuardReason, UiKey> = {
  money: "guardMoney",
  code: "guardCode",
  app: "guardApp",
  secret: "guardSecret",
  details: "guardDetails",
};
export const GUARD_WHY_KEYS: Record<CallGuardReason, UiKey> = {
  money: "guardWhyMoney",
  code: "guardWhyCode",
  app: "guardWhyApp",
  secret: "guardWhySecret",
  details: "guardWhyDetails",
};

const EVIDENCE_DETAIL: Record<CallGuardReason, string> = {
  money: "They asked for money, gift cards or crypto",
  code: "They asked for a code or password",
  app: "They asked you to install an app or let them control your computer",
  secret: "They told you to keep it secret or not to hang up",
  details: "They asked for personal details",
};

/** Evidence items for the tapped reasons (deduplicated, in the fixed order). */
export function callGuardEvidence(reasons: readonly CallGuardReason[]): EvidenceResult[] {
  const set = new Set(reasons);
  return CALL_GUARD_REASONS.filter((r) => set.has(r)).map((r) => ({
    check: `call_guard:${r}`,
    status: "flag" as const,
    detail: EVIDENCE_DETAIL[r],
    source: "Your report: tapped during the call",
    ms: 0,
  }));
}

/** Toggle a reason on or off; any reason on means the red alarm shows. */
export function toggleGuardReason(selected: CallGuardReason[], r: CallGuardReason): CallGuardReason[] {
  return selected.includes(r) ? selected.filter((x) => x !== r) : [...selected, r];
}

/** The account sent to /api/check after "I hung up" (mode call, labelled server-side). */
export function buildGuardSummary(lang: Lang, reasons: CallGuardReason[], onlyUsFailed: boolean): string {
  const ui = getDict(lang).ui;
  const lines = [ui.guardSummaryLead];
  if (reasons.length > 0) {
    lines.push(`${ui.guardSummaryAsked} ${reasons.map((r) => ui[GUARD_LABEL_KEYS[r]]).join("; ")}.`);
  }
  if (onlyUsFailed) lines.push(ui.guardSummaryCouldnt);
  return lines.join("\n");
}
