import type { RedFlag } from "./schema.ts";

/**
 * Normalize text for quote comparison: lowercase, curly quotes -> straight,
 * collapse whitespace runs to a single space.
 */
export function normalizeForQuoteMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export type QuoteVerification = {
  /** Red flags whose quote really appears in the input. */
  kept: RedFlag[];
  /** Red flags whose quote could not be found in the input. */
  dropped: RedFlag[];
};

/**
 * The model's quotes are only evidence if they are really in the message.
 * Keep a red flag only if its quote appears in the input (after normalizing
 * whitespace, curly/straight quote marks, and case); drop the rest.
 */
export function verifyQuotes(input: string, red_flags: RedFlag[]): QuoteVerification {
  const normalizedInput = normalizeForQuoteMatch(input);
  const kept: RedFlag[] = [];
  const dropped: RedFlag[] = [];
  for (const flag of red_flags) {
    const normalizedQuote = normalizeForQuoteMatch(flag.quote);
    // A quote must be a real, findable phrase: at least 4 characters after
    // normalization (a 1–2 char "quote" like "$" would match almost anything).
    if (
      normalizedQuote.length >= 4 &&
      normalizedInput.includes(normalizedQuote)
    ) {
      kept.push(flag);
    } else {
      dropped.push(flag);
    }
  }
  return { kept, dropped };
}
