import { getDict, type Lang } from "./i18n.ts";
import type { ClaimedIdentity } from "./schema.ts";

/**
 * "Ask something only the real one would know" (10b).
 *
 * AI can fake a voice, a face, a perfect message. It can't fake something the
 * person and the real caller both know and a scammer doesn't. This is NOT a
 * safe-word setup: nothing is stored or configured — the person simply asks
 * about something they both know.
 *
 * The card content depends on who the message claims to be:
 * - family_or_friend: ask about a shared memory; let them say their name.
 * - bank / government / company: the thing you both know is the REAL phone
 *   number — say you'll call back at the number on your card or the official
 *   site. A real one says yes; a scammer pushes you to stay on the line.
 *
 * In Listen mode the person taps the answer. "They couldn't / changed the
 * subject" or "They pushed back" is the person's own judgement: it triggers
 * the red alarm at once and is recorded as the code-side verdict reason
 * `failed_only_us_check` (so the 6d principle holds — the model never raises
 * the alarm itself).
 */

export type OnlyUsCard = {
  title: string;
  body: string;
  /** Button labels in Listen mode; null on result pages (question only). */
  yesLabel: string | null;
  noLabel: string | null;
  small: string;
  kind: "family" | "official";
};

export type OnlyUsAnswer = "yes" | "no";

export function onlyUsCardFor(lang: Lang, identity: ClaimedIdentity): OnlyUsCard | null {
  if (identity === "none") return null;
  const ui = getDict(lang).ui;
  const title = ui.onlyUsTitle;
  const small = ui.onlyUsSmall;
  if (identity === "family_or_friend") {
    return {
      title,
      body: ui.onlyUsFamilyBody,
      yesLabel: ui.onlyUsFamilyYes,
      noLabel: ui.onlyUsFamilyNo,
      small,
      kind: "family",
    };
  }
  // Bank / government / company: "Ask something only the real one would know"
  // looks wrong on a fake bank or USPS text — here the ask is to check with
  // them directly (the official number or website).
  return {
    title: ui.onlyUsTitleOfficial,
    body: ui.onlyUsOfficialBody,
    yesLabel: ui.onlyUsOfficialYes,
    noLabel: ui.onlyUsOfficialNo,
    small: ui.onlyUsSmallOfficial,
    kind: "official",
  };
}

/** What a tapped answer means. Only "no" raises the alarm; the AI never does. */
export function onlyUsOutcome(answer: OnlyUsAnswer): { alarm: boolean; bannerKey: "onlyUsFailedBanner" | "onlyUsGoodNote" } {
  return answer === "no"
    ? { alarm: true, bannerKey: "onlyUsFailedBanner" }
    : { alarm: false, bannerKey: "onlyUsGoodNote" };
}

/** Evidence item recorded when the person says the question was dodged. */
export const ONLY_US_FAILED_CHECK = "only_us_check:failed";
export const ONLY_US_FAILED_DETAIL =
  "You asked something only the real one would know, and they couldn't answer or pushed back";
export const ONLY_US_FAILED_SOURCE = "Your check: you asked the question";

/**
 * Listen-mode state for the card: shown once per call (as soon as a
 * /api/listen response names an identity), then the person's answer, then
 * an amber AI "dodge" prompt if the model hears the caller avoid the
 * question (amber only — the red button is still the person's tap).
 */
export type OnlyUsState = {
  /** The card has appeared (once per call). */
  shown: boolean;
  identity: ClaimedIdentity;
  /** The verified words where they claimed to be someone (shown on the card). */
  identityQuote: string | null;
  /** The person's tap: "yes" or "no", or null before they tap. */
  answer: OnlyUsAnswer | null;
  /** The model heard the caller dodge the question (amber prompt). */
  dodged: boolean;
  dodgeQuote: string | null;
};

export const INITIAL_ONLY_US_STATE: OnlyUsState = {
  shown: false,
  identity: "none",
  identityQuote: null,
  answer: null,
  dodged: false,
  dodgeQuote: null,
};

export type ListenReadingForOnlyUs = {
  claimed_identity: ClaimedIdentity;
  identity_quote?: string | null;
  dodged_question: boolean;
  dodge_quote: string | null;
};

/**
 * Fold a /api/listen response into the card state.
 * - The card appears once, on the first response that names an identity.
 * - After the card is up (and before the person taps "no"), a dodged_question
 *   from the model sets the amber prompt. It never sets `answer`.
 */
export function applyListenReading(state: OnlyUsState, r: ListenReadingForOnlyUs): OnlyUsState {
  if (!state.shown) {
    if (r.claimed_identity && r.claimed_identity !== "none") {
      return {
        ...state,
        shown: true,
        identity: r.claimed_identity,
        identityQuote: r.identity_quote ?? null,
      };
    }
    return state;
  }
  if (state.answer === null && r.dodged_question && r.dodge_quote) {
    return { ...state, dodged: true, dodgeQuote: r.dodge_quote };
  }
  return state;
}

/** The person tapped a button. "no" raises the alarm immediately; "yes" is calm. */
export function applyOnlyUsAnswer(state: OnlyUsState, answer: OnlyUsAnswer): OnlyUsState {
  if (!state.shown) return state;
  return { ...state, answer, dodged: answer === "no" ? false : state.dodged };
}

/** Should the next /api/listen request ask the model to judge a dodged question? */
export function shouldAskOnlyUs(state: OnlyUsState): boolean {
  return state.shown && state.answer === null;
}

/** Pass to /api/check when the person stops: "no" is recorded as a verdict reason. */
export function onlyUsFailedFlag(state: OnlyUsState): boolean {
  return state.shown && state.answer === "no";
}
