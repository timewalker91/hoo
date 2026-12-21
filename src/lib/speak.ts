import type { Lang } from "./i18n.ts";
import { SPEECH_LANGS } from "./speech.ts";
import type { CheckResponse } from "./check-flow.ts";
import { planSteps } from "./result-steps.ts";
import { getDict } from "./i18n.ts";

/**
 * What "Read aloud" says on the result screen (12h): the verdict word, the
 * one sentence, and step 1. Never "safe" (the verdict texts never contain
 * it). Only spoken when the person taps the button — never on its own.
 */
export function verdictSpeech(result: CheckResponse, lang: Lang): string {
  const ui = getDict(lang).ui;
  const { steps } = planSteps({
    lang,
    level: result.verdict.level,
    actions: result.actions,
    claimedIdentity: result.claimed_identity,
    identityQuote: result.identity_quote,
    isCall: result.mode === "call" || result.mode === "call_transcript",
  });
  const first = steps[0];
  const step1 = first
    ? first.kind === "text"
      ? first.text
      : first.identity === "family_or_friend"
        ? ui.onlyUsTitle
        : ui.onlyUsTitleOfficial
    : "";
  return [`${result.verdict.title}.`, result.verdict.explanation, step1].filter(Boolean).join(" ");
}

/** Speak a line with the browser's voice for the given language (no-op without one). */
export function speakLine(text: string, lang: Lang): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = SPEECH_LANGS[lang];
  const prefix = SPEECH_LANGS[lang].slice(0, 2).toLowerCase();
  const voice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith(prefix));
  if (voice) u.voice = voice;
  u.rate = 0.95;
  synth.speak(u);
}
