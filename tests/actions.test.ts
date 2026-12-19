import { describe, expect, it } from "vitest";
import { actionCategory, buildActions } from "../src/lib/actions.ts";
import { callFixedLines } from "../src/lib/call.ts";
import { getDict, LANGS } from "../src/lib/i18n.ts";
import { PAID_HELP_SOURCE_URL, PAID_METHODS, paidHelp } from "../src/lib/paid-help.ts";

const ui = getDict("en").ui;
const BANK = "Call your bank using the number on the back of your card.";

describe("actionCategory", () => {
  it("maps scam types and agency claims", () => {
    expect(actionCategory("tech_support", "")).toBe("tech");
    expect(actionCategory("romance", "")).toBe("relationship");
    expect(actionCategory("pig_butchering", "")).toBe("relationship");
    expect(actionCategory("bank_impersonation", "Valley Bank")).toBe("bank");
    expect(actionCategory("other", "This is Medicare calling about your card")).toBe("government");
    expect(actionCategory("gift_card", "IRS: you owe back taxes")).toBe("government");
    expect(actionCategory("other", "这里是公安局")).toBe("government");
    expect(actionCategory("other", "Le habla la policía")).toBe("government");
    expect(actionCategory("fake_toll_delivery", "Pay your toll")).toBe("general");
  });
});

describe("buildActions", () => {
  it("a Medicare caller is not told to call the bank, and nothing repeats", () => {
    const a = buildActions({
      lang: "en",
      level: "high_risk",
      scamType: "other",
      text: "Someone from Medicare said my card was suspended",
      isCall: true,
    });
    expect(a.slice(0, 2)).toEqual(callFixedLines("en"));
    expect(a).not.toContain(BANK);
    expect(a).not.toContain(ui.actGovernment); // the fixed call line already covers it
    expect(new Set(a).size).toBe(a.length);
    expect(a.join(" ")).toContain("reportfraud.ftc.gov");
    expect(a.join(" ")).toContain("877-908-3360");
  });

  it("a government text (not a call) gets the agency line instead of the bank line", () => {
    const a = buildActions({ lang: "en", level: "high_risk", scamType: "other", text: "IRS notice", isCall: false });
    expect(a).toContain(ui.actGovernment);
    expect(a).not.toContain(BANK);
  });

  it("bank impersonation keeps the bank line", () => {
    const a = buildActions({ lang: "en", level: "high_risk", scamType: "bank_impersonation", text: "", isCall: false });
    expect(a).toContain(BANK);
  });

  it("tech support gets the pop-up and shut-down lines", () => {
    const a = buildActions({ lang: "en", level: "high_risk", scamType: "tech_support", text: "", isCall: false });
    expect(a).toContain(ui.actTechPopups);
    expect(a).toContain(ui.actTechShutdown);
    expect(a).not.toContain(BANK);
  });

  it("romance and investment scams: stop sending money, talk to someone you trust", () => {
    const a = buildActions({ lang: "en", level: "reported", scamType: "pig_butchering", text: "", isCall: false });
    expect(a[0]).toBe(ui.actStopSending);
    expect(a).toContain(ui.actTalkTrusted);
    expect(a).not.toContain(BANK);
    // One stop line, not "Stop all payments and replies." plus a second "stop sending".
    expect(a.filter((l) => /^stop/i.test(l))).toEqual([ui.actStopSending]);
  });

  it("careful results get a tailored contact line", () => {
    const gov = buildActions({ lang: "en", level: "careful", scamType: "other", text: "Social Security", isCall: false });
    expect(gov).toEqual([
      "Don't click links or call numbers in the message.",
      ui.actGovernment,
      "Ask someone you trust before you pay or reply.",
    ]);
    const general = buildActions({ lang: "en", level: "careful", scamType: "none", text: "hi", isCall: false });
    expect(general[1]).toBe(ui.actContactTrusted);
  });

  it("no scam signs stays exactly the one line (plus the call lines on calls)", () => {
    expect(buildActions({ lang: "en", level: "no_signs", scamType: "none", text: "", isCall: false })).toEqual([
      "No scam signs found. If unsure, call the company on a number you trust.",
    ]);
    expect(buildActions({ lang: "en", level: "no_signs", scamType: "none", text: "", isCall: true })).toEqual([
      ...callFixedLines("en"),
      "No scam signs found. If unsure, call the company on a number you trust.",
    ]);
  });

  it("works in every language", () => {
    for (const lang of LANGS) {
      const a = buildActions({ lang, level: "high_risk", scamType: "tech_support", text: "", isCall: false });
      expect(a).toContain(getDict(lang).ui.actTechShutdown);
    }
  });
});

describe("paid help (FTC)", () => {
  it("covers the five methods in every language, with the FTC source", () => {
    expect(PAID_HELP_SOURCE_URL).toBe("https://consumer.ftc.gov/articles/what-do-if-you-were-scammed");
    for (const lang of LANGS) {
      const h = paidHelp(lang);
      expect(h.heading.length).toBeGreaterThan(0);
      for (const m of PAID_METHODS) {
        expect(h.methods[m].label.length, `${lang}:${m}`).toBeGreaterThan(0);
        expect(h.methods[m].steps.length, `${lang}:${m}`).toBeGreaterThan(0);
      }
      expect(h.report).toContain("ReportFraud.ftc.gov");
      expect(h.sourceLabel).toContain("FTC");
    }
  });

  it("adds no phone numbers the FTC page doesn't give, and never says 'safe'", () => {
    for (const lang of LANGS) {
      const all = JSON.stringify(paidHelp(lang));
      expect(all).not.toMatch(/\d{3}[-.\s]\d{3}[-.\s]\d{4}/);
      expect(/\bsafe\b/i.test(all)).toBe(false);
    }
  });
});
