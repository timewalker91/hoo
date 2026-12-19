import { getDict, type Lang } from "./i18n.ts";
import type { VerdictLevel } from "./verdict.ts";
import type { ClaimedIdentity } from "./schema.ts";

/**
 * Module 2, "What to do now" (11b): at most 3 steps, everything else goes
 * under "More details".
 *
 * - Calls: the caller-ID line and the hang-up/call-back line are merged into
 *   step 1 ("Caller ID can be faked. Hang up and call the number…").
 * - When the message claims to be someone (claimed_identity), the "Ask
 *   something only the real one would know" card takes the place of the
 *   contact line ("call the bank / agency / company yourself").
 * - The AARP helpline line is kept: as a step if it fits in the 3, otherwise
 *   under "More details".
 * - No scam signs found: no steps at all (the one sentence says it).
 */
export type ResultStep =
  | { kind: "text"; text: string }
  | { kind: "onlyUs"; identity: ClaimedIdentity; quote: string | null };

export type StepPlan = { steps: ResultStep[]; more: string[] };

export const MAX_STEPS = 3;
const AARP_DIGITS = "877-908-3360";

export function planSteps(opts: {
  lang: Lang;
  level: VerdictLevel;
  actions: string[];
  claimedIdentity: ClaimedIdentity;
  identityQuote: string | null;
  isCall: boolean;
}): StepPlan {
  const ui = getDict(opts.lang).ui;
  if (opts.level === "no_signs") return { steps: [], more: [] };

  // Lines that answer "who do I contact?" — replaced by the only-us card.
  const contactLines = new Set<string>([
    ui.actGovernment,
    ui.actBank,
    ui.actTechPopups,
    ui.actTechShutdown,
    ui.actTalkTrusted,
    ui.actNoMoneyStrangers,
    ui.actContactTrusted,
    ui.nextStepsCall,
    "Call your bank using the number on the back of your card.",
  ]);
  const hasOnlyUs = opts.claimedIdentity !== "none";
  const card: ResultStep = {
    kind: "onlyUs",
    identity: opts.claimedIdentity,
    quote: opts.identityQuote,
  };

  const tokens: ResultStep[] = [];
  let callPlaced = false;
  let cardPlaced = false;
  for (const a of opts.actions) {
    if (opts.isCall && (a === ui.callerIdFaked || a === ui.callHangUp)) {
      if (!callPlaced) {
        // One step for the two fixed call lines.
        tokens.push({ kind: "text", text: `${ui.callerIdFaked} ${ui.callHangUp}` });
        callPlaced = true;
      }
      continue;
    }
    if (hasOnlyUs && contactLines.has(a)) {
      if (!cardPlaced) {
        tokens.push(card);
        cardPlaced = true;
      }
      continue;
    }
    tokens.push({ kind: "text", text: a });
  }
  if (hasOnlyUs && !cardPlaced) {
    // No contact line left to replace (calls already carry the call-back
    // number in step 1): the card goes after the caller-ID line and the
    // stop line — step 2 normally, step 3 for calls.
    const insertAt = Math.min(callPlaced ? 2 : 1, tokens.length);
    tokens.splice(insertAt, 0, card);
  }

  const steps = tokens.slice(0, MAX_STEPS);
  const more = tokens
    .slice(MAX_STEPS)
    .map((t) => (t.kind === "text" ? t.text : ""))
    .filter(Boolean);

  // Keep the AARP helpline line somewhere: among the steps or under details.
  const everything = [...steps.map((s) => (s.kind === "text" ? s.text : "")), ...more].join(" ");
  if (!everything.includes(AARP_DIGITS)) {
    more.push(ui.nextStepsHelp);
  }

  return { steps, more };
}
