import { describe, expect, it } from "vitest";
import { normalizeForQuoteMatch, verifyQuotes } from "../src/lib/quotes.ts";
import type { RedFlag } from "../src/lib/schema.ts";

function flag(quote: string, why = "why"): RedFlag {
  return { quote, why };
}

describe("verifyQuotes", () => {
  const input =
    "Your account shows $86,400 in profit! You need to pay the 10% withdrawal tax of $8,640 before funds can be released.";

  it("keeps an exact quote", () => {
    const { kept, dropped } = verifyQuotes(input, [
      flag("pay the 10% withdrawal tax"),
    ]);
    expect(kept).toHaveLength(1);
    expect(dropped).toHaveLength(0);
  });

  it("drops a quote that is not in the input", () => {
    const { kept, dropped } = verifyQuotes(input, [
      flag("send bitcoin to this wallet immediately"),
    ]);
    expect(kept).toHaveLength(0);
    expect(dropped).toHaveLength(1);
    expect(dropped[0].quote).toBe("send bitcoin to this wallet immediately");
  });

  it("keeps a quote that differs only in case and whitespace", () => {
    const { kept } = verifyQuotes(input, [
      flag("PAY   the\n10% withdrawal   TAX"),
    ]);
    expect(kept).toHaveLength(1);
  });

  it("keeps a quote that uses straight quotes when the input uses curly ones", () => {
    const curlyInput =
      "We detected a \u201Cfraudulent payment\u201D on your card. Please send the code we texted you.";
    const { kept } = verifyQuotes(curlyInput, [
      flag('a "fraudulent payment"'),
    ]);
    expect(kept).toHaveLength(1);
  });

  it("keeps and drops in the same call", () => {
    const { kept, dropped } = verifyQuotes(input, [
      flag("withdrawal tax of $8,640"),
      flag("totally fabricated quote"),
    ]);
    expect(kept.map((f) => f.quote)).toEqual(["withdrawal tax of $8,640"]);
    expect(dropped.map((f) => f.quote)).toEqual(["totally fabricated quote"]);
  });

  it("normalizes whitespace, quotes, and case", () => {
    expect(normalizeForQuoteMatch('  Hello \u201CWorld\u201D  ')).toBe('hello "world"');
  });

  it("drops empty quotes", () => {
    const { kept, dropped } = verifyQuotes(input, [flag("   ")]);
    expect(kept).toHaveLength(0);
    expect(dropped).toHaveLength(1);
  });

  it("drops quotes shorter than 4 characters, even if they appear in the input", () => {
    const { kept, dropped } = verifyQuotes(input, [flag("$")]);
    expect(kept).toHaveLength(0);
    expect(dropped).toHaveLength(1);
  });

  it("keeps a 4-character quote that appears in the input", () => {
    const { kept } = verifyQuotes(input, [flag("86,4")]);
    expect(kept).toHaveLength(1);
  });
});
