/**
 * Find where each verified quote sits in the message so the UI can highlight it.
 * Handles exact matches, case differences, and whitespace differences
 * (newlines/spaces inside the quote).
 */

export type HighlightRange = { start: number; end: number };

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findQuoteRange(text: string, quote: string): HighlightRange | null {
  const q = quote.trim();
  if (q.length < 2) return null;

  const exact = text.indexOf(q);
  if (exact >= 0) return { start: exact, end: exact + q.length };

  const lowerText = text.toLowerCase();
  const lowerQuote = q.toLowerCase();
  const ci = lowerText.indexOf(lowerQuote);
  if (ci >= 0) return { start: ci, end: ci + q.length };

  // Whitespace-flexible match: tokens joined by \s+.
  const tokens = q.split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (tokens.length === 0) return null;
  const re = new RegExp(tokens.join("\\s+"), "i");
  const m = re.exec(text);
  if (m && m.index >= 0) return { start: m.index, end: m.index + m[0].length };

  return null;
}

/** Ranges for many quotes, sorted and de-overlapped (earlier/longer wins). */
export function buildHighlights(text: string, quotes: string[]): HighlightRange[] {
  const found: HighlightRange[] = [];
  for (const q of quotes) {
    const r = findQuoteRange(text, q);
    if (r) found.push(r);
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: HighlightRange[] = [];
  for (const r of found) {
    const last = out[out.length - 1];
    if (last && r.start < last.end) {
      // Overlap: keep the earlier one (or extend if fully inside).
      if (r.end > last.end && r.start <= last.start) last.end = r.end;
      continue;
    }
    out.push({ ...r });
  }
  return out;
}
