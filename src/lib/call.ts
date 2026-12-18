import { getDict, type Lang, type UiKey } from "./i18n.ts";

/**
 * Phone-call mode: no recording. The person answers a short guided recap
 * from memory; the answers are combined into one text, labelled as their own
 * account of the call, and that text goes through the normal pipeline
 * (quote verification checks against this combined text).
 */

export const CALL_FIELDS = ["who", "want", "how", "pressure", "number", "other"] as const;
export type CallField = (typeof CALL_FIELDS)[number];
export type CallAnswers = Partial<Record<CallField, string>>;

export const MAX_CALL_FIELD_LENGTH = 2000;

/** Short, neutral labels used inside the combined text (not the questions). */
export const RECAP_LABEL_KEYS: Record<CallField, UiKey> = {
  who: "recapWho",
  want: "recapWant",
  how: "recapHow",
  pressure: "recapPressure",
  number: "recapNumber",
  other: "recapOther",
};

/** Question shown above each box on the page. */
export const CALL_QUESTION_KEYS: Record<CallField, UiKey> = {
  who: "callWho",
  want: "callWant",
  how: "callHow",
  pressure: "callPressure",
  number: "callNumber",
  other: "callOther",
};

export function hasAnyCallAnswer(answers: CallAnswers): boolean {
  return CALL_FIELDS.some((f) => (answers[f] ?? "").trim().length > 0);
}

/**
 * Combine the answers into one text. Empty answers are left out. The labels
 * are short and neutral on purpose: the question texts list payment methods
 * ("gift cards, wire, crypto…") and must never reach the pattern checks.
 */
export function assembleCallRecap(answers: CallAnswers, lang: Lang): string {
  const ui = getDict(lang).ui;
  const lines = [ui.recapHeader];
  for (const f of CALL_FIELDS) {
    const v = (answers[f] ?? "").trim();
    if (v) lines.push(`${ui[RECAP_LABEL_KEYS[f]]}: ${v}`);
  }
  return lines.join("\n");
}

/** Fixed lines shown on every phone-call result, before the usual actions. */
export function callFixedLines(lang: Lang): string[] {
  const ui = getDict(lang).ui;
  return [ui.callerIdFaked, ui.callHangUp];
}
