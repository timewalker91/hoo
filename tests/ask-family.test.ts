import { describe, expect, it } from "vitest";
import {
  ASK_FAMILY_MAX_REASONS,
  buildAskFamilySummary,
  smsHref,
  whatsappHref,
  withOriginalMessage,
} from "../src/lib/ask-family.ts";
import { getDict, LANGS } from "../src/lib/i18n.ts";

const LINK = "https://second-look.example";
const MESSAGE = "Hi Grandma, it's me. Buy two $100 Apple gift cards and send me the codes. Don't tell Mom.";

describe("buildAskFamilySummary", () => {
  it("is result + 1–2 warning signs + 'Can you call me?' + the site link", () => {
    const s = buildAskFamilySummary({
      lang: "en",
      resultTitle: "High risk",
      reasons: ["Asks you to pay with gift cards.", "Asks to keep it secret.", "Third reason is left out."],
      link: LINK,
    });
    expect(s).toBe(
      "I got a message and checked it with Second Look. Result: High risk. Warning signs: Asks you to pay with gift cards; Asks to keep it secret. Can you call me? https://second-look.example",
    );
    expect(s).not.toContain("Third reason");
    expect(ASK_FAMILY_MAX_REASONS).toBe(2);
  });

  it("leaves out the warning-signs sentence when there are no reasons", () => {
    const s = buildAskFamilySummary({ lang: "en", resultTitle: "Be careful", reasons: [], link: LINK });
    expect(s).toBe(
      "I got a message and checked it with Second Look. Result: Be careful. Can you call me? https://second-look.example",
    );
    expect(s).not.toContain("Warning signs");
  });

  it("is in the page language, with no leftover {placeholders}", () => {
    for (const lang of LANGS) {
      const ui = getDict(lang).ui;
      const title = getDict(lang).verdict.high_risk.title;
      const s = buildAskFamilySummary({ lang, resultTitle: title, reasons: [ui.nextStepsCall], link: LINK });
      expect(s).not.toMatch(/\{[a-z]+\}/);
      expect(s).toContain(LINK);
    }
    expect(buildAskFamilySummary({ lang: "zh", resultTitle: "高风险", reasons: ["要求买礼品卡"], link: LINK })).toContain("结果：高风险");
    expect(buildAskFamilySummary({ lang: "es", resultTitle: "Riesgo alto", reasons: ["Pide tarjetas"], link: LINK })).toContain("Resultado: Riesgo alto");
  });

  it("never includes the original message by default", () => {
    const s = buildAskFamilySummary({ lang: "en", resultTitle: "High risk", reasons: ["x"], link: LINK });
    expect(s).not.toContain("gift cards");
  });
});

describe("include the message itself", () => {
  it("adds the original message after the summary only when asked", () => {
    const summary = buildAskFamilySummary({ lang: "en", resultTitle: "High risk", reasons: ["Asks for gift cards"], link: LINK });
    const withMsg = withOriginalMessage(summary, MESSAGE, "The message I got:");
    expect(withMsg.startsWith(summary)).toBe(true);
    expect(withMsg).toContain("The message I got:\n" + MESSAGE);
    expect(withOriginalMessage(summary, "   ", "x")).toBe(summary);
  });
});

describe("SMS and WhatsApp links never carry the original message", () => {
  it("encode only the summary", () => {
    const summary = buildAskFamilySummary({ lang: "en", resultTitle: "High risk", reasons: ["Asks for gift cards"], link: LINK });
    const sms = smsHref(summary);
    const wa = whatsappHref(summary);
    expect(sms.startsWith("sms:?body=")).toBe(true);
    expect(wa.startsWith("https://wa.me/?text=")).toBe(true);
    for (const url of [sms, wa]) {
      const body = decodeURIComponent(url.slice(url.indexOf("=") + 1));
      expect(body).toBe(summary);
      expect(body).not.toContain("Don't tell Mom");
      expect(url).not.toContain("Grandma");
      // Even if the summary itself mentions gift cards, the original message text never appears.
      expect(url).not.toContain(encodeURIComponent(MESSAGE));
    }
  });

  it("encodes newlines and punctuation safely", () => {
    const summary = "Line one & line two? Result: 100% — ok";
    expect(smsHref(summary)).not.toContain(" ");
    expect(decodeURIComponent(smsHref(summary).replace("sms:?body=", ""))).toBe(summary);
  });
});
