import { describe, expect, it } from "vitest";
import {
  DICTS,
  LANGS,
  actionsFor,
  getDict,
  reasonText,
  verdictText,
  type Dict,
} from "../src/lib/i18n.ts";
import { ALL_STAGE_IDS, SCRIPTS } from "../src/lib/scripts.ts";
import { VERDICT_LEVELS, VERDICT_RULES } from "../src/lib/verdict.ts";

function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => allStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => allStrings(v, out));
  return out;
}

describe("i18n", () => {
  it("has en, zh, es", () => {
    expect([...LANGS]).toEqual(["en", "zh", "es"]);
  });

  it.each(LANGS)("%s has every verdict title and explanation", (lang) => {
    for (const level of VERDICT_LEVELS) {
      const v = verdictText(lang, level);
      expect(v.title.trim().length, `${lang}.${level}.title`).toBeGreaterThan(0);
      expect(v.explanation.trim().length, `${lang}.${level}.explanation`).toBeGreaterThan(0);
    }
  });

  it.each(LANGS)("%s has every reason rule", (lang) => {
    for (const rule of VERDICT_RULES) {
      expect(reasonText(lang, rule).trim().length, `${lang}.${rule}`).toBeGreaterThan(0);
    }
  });

  it.each(LANGS)("%s has actions for every verdict level", (lang) => {
    for (const level of VERDICT_LEVELS) {
      const actions = actionsFor(lang, level);
      expect(actions.length, `${lang}.${level}`).toBeGreaterThan(0);
      for (const a of actions) expect(a.trim().length).toBeGreaterThan(0);
    }
  });

  it.each(LANGS)("%s has tracker labels for every script and stage", (lang) => {
    const d: Dict = getDict(lang);
    for (const scam_type of Object.keys(SCRIPTS)) {
      expect(d.scriptNames[scam_type]?.trim().length, `${lang}.scriptNames.${scam_type}`).toBeGreaterThan(0);
    }
    for (const id of ALL_STAGE_IDS) {
      expect(d.trackerStages[id]?.label.trim().length, `${lang}.trackerStages.${id}.label`).toBeGreaterThan(0);
      expect(d.trackerStages[id]?.next.trim().length, `${lang}.trackerStages.${id}.next`).toBeGreaterThan(0);
    }
  });

  it.each(LANGS)("%s has share labels", (lang) => {
    const s = getDict(lang).share;
    for (const key of ["heading", "verdict", "quotes", "actions", "footer"] as const) {
      expect(s[key].trim().length, `${lang}.share.${key}`).toBeGreaterThan(0);
    }
  });

  it("has the same ui keys in all 3 languages, all non-empty", () => {
    const enKeys = Object.keys(DICTS.en.ui).sort();
    for (const lang of LANGS) {
      expect(Object.keys(DICTS[lang].ui).sort(), lang).toEqual(enKeys);
      for (const [k, v] of Object.entries(DICTS[lang].ui)) {
        // The headline's tail ("？" in Chinese) is empty in English and Spanish.
        if (k === "homeHeadlinePost") continue;
        expect(v.trim().length, `${lang}.ui.${k}`).toBeGreaterThan(0);
      }
    }
  });

  it("en partial note matches the required wording", () => {
    expect(DICTS.en.ui.partialNote).toBe(
      "The reading model isn't connected yet, so this result uses the rule checks only.",
    );
  });

  it("en no_signs action is exactly the allowed wording", () => {
    expect(actionsFor("en", "no_signs")).toEqual([
      "No scam signs found. If unsure, call the company on a number you trust.",
    ]);
  });

  it("never uses the word 'safe' in any user-facing string, in any language", () => {
    for (const lang of LANGS) {
      for (const str of allStrings(DICTS[lang])) {
        expect(/\bsafe\b/i.test(str), `${lang}: ${str}`).toBe(false);
      }
    }
  });

  it("high_risk actions include the bank-card number, ic3.gov, reportfraud.ftc.gov and AARP helpline", () => {
    const joined = actionsFor("en", "high_risk").join(" ");
    expect(joined).toContain("number on the back of your card");
    expect(joined).toContain("ic3.gov");
    expect(joined).toContain("reportfraud.ftc.gov");
    expect(joined).toContain("877-908-3360");
  });

  it("zh and es titles differ from en", () => {
    expect(verdictText("zh", "high_risk").title).not.toBe(verdictText("en", "high_risk").title);
    expect(verdictText("es", "high_risk").title).not.toBe(verdictText("en", "high_risk").title);
  });
});
