import { describe, expect, it } from "vitest";
import { MAX_STEPS, planSteps, type ResultStep } from "../src/lib/result-steps.ts";
import { buildActions } from "../src/lib/actions.ts";
import { callFixedLines } from "../src/lib/call.ts";
import { getDict, LANGS } from "../src/lib/i18n.ts";

const ui = getDict("en").ui;
const texts = (steps: ResultStep[]) => steps.map((s) => (s.kind === "text" ? s.text : "[[card]]"));

function plan(over: Partial<Parameters<typeof planSteps>[0]> = {}) {
  return planSteps({
    lang: "en",
    level: "high_risk",
    actions: buildActions({ lang: "en", level: "high_risk", scamType: "bank_impersonation", text: "", isCall: false }),
    claimedIdentity: "none",
    identityQuote: null,
    isCall: false,
    ...over,
  });
}

describe("11b: What to do now — at most 3 steps, the rest under More details", () => {
  it("high risk: stop, contact, report as the 3 steps; AARP line goes to details", () => {
    const p = plan();
    expect(p.steps).toHaveLength(MAX_STEPS);
    expect(texts(p.steps)).toEqual([
      "Stop all payments and replies.",
      "Call your bank using the number on the back of your card.",
      "Report it at ic3.gov and reportfraud.ftc.gov.",
    ]);
    expect(p.more.join(" ")).toContain("877-908-3360");
  });

  it("a claimed identity puts the only-us card in place of the contact line", () => {
    const p = plan({ claimedIdentity: "bank_or_card", identityQuote: "Valley Bank Security" });
    expect(texts(p.steps)).toEqual([
      "Stop all payments and replies.",
      "[[card]]",
      "Report it at ic3.gov and reportfraud.ftc.gov.",
    ]);
    expect(p.steps[1]).toEqual({ kind: "onlyUs", identity: "bank_or_card", quote: "Valley Bank Security" });
    expect(p.more.join(" ")).not.toContain("number on the back of your card");
  });

  it("be careful: no-click, contact/card, ask someone you trust; AARP line in details", () => {
    const actions = buildActions({ lang: "en", level: "careful", scamType: "none", text: "", isCall: false });
    const p = plan({ level: "careful", actions });
    expect(texts(p.steps)).toEqual([
      "Don't click links or call numbers in the message.",
      ui.actContactTrusted,
      "Ask someone you trust before you pay or reply.",
    ]);
    expect(p.more.join(" ")).toContain("877-908-3360");

    const withCard = plan({ level: "careful", actions, claimedIdentity: "family_or_friend", identityQuote: "it's me" });
    expect(texts(withCard.steps)).toEqual([
      "Don't click links or call numbers in the message.",
      "[[card]]",
      "Ask someone you trust before you pay or reply.",
    ]);
  });

  it("calls: the caller-ID and hang-up lines are merged into step 1", () => {
    const actions = buildActions({ lang: "en", level: "high_risk", scamType: "other", text: "Medicare", isCall: true });
    expect(actions.slice(0, 2)).toEqual(callFixedLines("en"));
    const p = plan({ actions, isCall: true, claimedIdentity: "government_or_police", identityQuote: "Medicare" });
    expect(p.steps).toHaveLength(3);
    expect(texts(p.steps)[0]).toBe(`${ui.callerIdFaked} ${ui.callHangUp}`);
    expect(texts(p.steps)[1]).toBe("Stop all payments and replies.");
    expect(texts(p.steps)[2]).toBe("[[card]]");
    expect(p.more.join(" ")).toContain("ic3.gov");
    expect(p.more.join(" ")).toContain("877-908-3360");
  });

  it("romance / investment: the merged stop line stays a step, then the card, then report", () => {
    const actions = buildActions({ lang: "en", level: "reported", scamType: "pig_butchering", text: "", isCall: false });
    const p = plan({ level: "reported", actions, claimedIdentity: "family_or_friend", identityQuote: null });
    expect(texts(p.steps)).toEqual([
      "Stop all payments and replies, even if they say it's the last payment.",
      "[[card]]",
      "Report it at ic3.gov and reportfraud.ftc.gov.",
    ]);
  });

  it("never lists the AARP line twice, and keeps it when it fits in the steps", () => {
    const actions = ["Stop all payments and replies.", "Free help: AARP Fraud Watch Network Helpline, 877-908-3360 (also for non-members)."];
    const p = plan({ actions });
    expect(texts(p.steps)).toEqual(actions);
    expect(p.more.join(" ")).not.toContain("877-908-3360");
  });

  it("no scam signs found: no steps at all", () => {
    const p = plan({ level: "no_signs", actions: buildActions({ lang: "en", level: "no_signs", scamType: "none", text: "", isCall: false }) });
    expect(p.steps).toEqual([]);
    expect(p.more).toEqual([]);
  });

  it("works in every language (card and AARP line present)", () => {
    for (const lang of LANGS) {
      const actions = buildActions({ lang, level: "high_risk", scamType: "bank_impersonation", text: "", isCall: false });
      const p = plan({ lang, actions, claimedIdentity: "bank_or_card", identityQuote: "x" });
      expect(p.steps.some((s) => s.kind === "onlyUs"), lang).toBe(true);
      expect(p.steps.length, lang).toBeLessThanOrEqual(3);
      expect(p.more.join(" "), lang).toContain("877-908-3360");
    }
  });
});
