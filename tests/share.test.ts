import { describe, expect, it } from "vitest";
import { buildShareText } from "../src/lib/share.ts";

describe("buildShareText", () => {
  const input = {
    lang: "en" as const,
    level: "high_risk" as const,
    quotes: ["q1 quote", "q2 quote", "q3 quote", "q4 quote", "q5 quote"],
    actions: ["Stop all payments and replies.", "Call your bank."],
  };

  it("includes verdict, top 3 quotes, actions, and footer", () => {
    const text = buildShareText(input);
    expect(text).toContain("Second Look summary");
    expect(text).toContain("High risk");
    expect(text).toContain('"q1 quote"');
    expect(text).toContain('"q3 quote"');
    expect(text).not.toContain("q4 quote");
    expect(text).not.toContain("q5 quote");
    expect(text).toContain("Stop all payments and replies.");
    expect(text).toContain("not legal or financial advice");
  });

  it("works in Chinese and Spanish", () => {
    const zh = buildShareText({ ...input, lang: "zh" });
    expect(zh).toContain("Second Look 检查结果");
    expect(zh).toContain("高风险");
    const es = buildShareText({ ...input, lang: "es" });
    expect(es).toContain("Resumen de Second Look");
    expect(es).toContain("Riesgo alto");
  });

  it("omits the quotes section when there are no verified quotes", () => {
    const text = buildShareText({ ...input, level: "no_signs", quotes: [], actions: ["No scam signs found. If unsure, call your bank."] });
    expect(text).not.toContain("Red flags found");
    expect(text).toContain("No scam signs found. If unsure, call your bank.");
  });
});
