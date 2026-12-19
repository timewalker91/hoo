import { describe, expect, it } from "vitest";
import { getDict, LANGS } from "../src/lib/i18n.ts";

describe("home page example card", () => {
  it("has a made-up message with two highlight phrases that really appear, in order, in every language", () => {
    for (const lang of LANGS) {
      const ui = getDict(lang).ui;
      expect(ui.exampleLabel.length, lang).toBeGreaterThan(0);
      expect(ui.exampleVerdict.length, lang).toBeGreaterThan(0);
      expect(ui.exampleNote1.length, lang).toBeGreaterThan(0);
      expect(ui.exampleNote2.length, lang).toBeGreaterThan(0);
      const i1 = ui.exampleText.indexOf(ui.exampleHl1);
      const i2 = ui.exampleText.indexOf(ui.exampleHl2);
      expect(i1, `${lang}: hl1 not in text`).toBeGreaterThanOrEqual(0);
      expect(i2, `${lang}: hl2 not in text`).toBeGreaterThan(i1);
    }
  });

  it("uses no real phone number or domain (fictional example only)", () => {
    for (const lang of LANGS) {
      const ui = getDict(lang).ui;
      expect(ui.exampleText).not.toMatch(/https?:\/\/|www\.|\.(com|net|org)\b|\d{3}[-.\s]\d{3}[-.\s]\d{4}/);
    }
  });
});
