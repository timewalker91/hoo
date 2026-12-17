import { getDict, type Lang } from "./i18n.ts";
import type { VerdictLevel } from "./verdict.ts";

/**
 * Plain-text family summary for copy or the phone's share sheet.
 * Built in the browser (or anywhere) from a result the user already has;
 * nothing is stored or sent anywhere.
 */
export type ShareInput = {
  lang: Lang;
  level: VerdictLevel;
  /** Verified red-flag quotes, most important first. Only the top 3 are shown. */
  quotes: string[];
  actions: string[];
};

export function buildShareText(input: ShareInput): string {
  const d = getDict(input.lang);
  const v = d.verdict[input.level];
  const lines: string[] = [];
  lines.push(`${d.share.heading}`);
  lines.push("");
  lines.push(`${d.share.verdict}: ${v.title}`);
  lines.push(v.explanation);
  if (input.quotes.length > 0) {
    lines.push("");
    lines.push(`${d.share.quotes}:`);
    for (const q of input.quotes.slice(0, 3)) {
      lines.push(`• "${q}"`);
    }
  }
  lines.push("");
  lines.push(`${d.share.actions}:`);
  for (const a of input.actions) {
    lines.push(`• ${a}`);
  }
  lines.push("");
  lines.push(d.share.footer);
  return lines.join("\n");
}
