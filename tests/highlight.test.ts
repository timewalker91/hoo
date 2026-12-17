import { describe, expect, it } from "vitest";
import { buildHighlights, findQuoteRange } from "../src/lib/highlight.ts";

describe("findQuoteRange", () => {
  const text = "You need to pay the 10% withdrawal tax of $8,640 before funds can be released.";

  it("finds an exact quote", () => {
    const r = findQuoteRange(text, "withdrawal tax");
    expect(r).not.toBeNull();
    expect(text.slice(r!.start, r!.end)).toBe("withdrawal tax");
  });

  it("finds a quote that differs in case", () => {
    const r = findQuoteRange(text, "PAY THE 10% WITHDRAWAL TAX");
    expect(r).not.toBeNull();
    expect(text.slice(r!.start, r!.end)).toBe("pay the 10% withdrawal tax");
  });

  it("finds a quote that differs in whitespace", () => {
    const r = findQuoteRange(text, "withdrawal\n  tax");
    expect(r).not.toBeNull();
    expect(text.slice(r!.start, r!.end)).toBe("withdrawal tax");
  });

  it("returns null for a fabricated quote", () => {
    expect(findQuoteRange(text, "send bitcoin now")).toBeNull();
  });
});

describe("buildHighlights", () => {
  const text = "Pay the fee now. Pay the fee today.";

  it("sorts ranges and drops overlaps", () => {
    const ranges = buildHighlights(text, ["the fee today", "Pay the fee", "the fee"]);
    expect(ranges).toHaveLength(2);
    expect(text.slice(ranges[0].start, ranges[0].end)).toBe("Pay the fee");
    expect(text.slice(ranges[1].start, ranges[1].end)).toBe("the fee today");
  });

  it("ignores quotes that are not in the text", () => {
    expect(buildHighlights(text, ["not here at all"])).toEqual([]);
  });
});
