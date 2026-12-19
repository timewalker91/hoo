import { getDict, type Lang } from "./i18n.ts";

/**
 * "Ask my family": a short summary to send to someone you trust.
 *
 * The summary is: result + 1–2 short warning signs + "Can you call me?" + the
 * site link. The original message is OPTIONAL (the checkbox is off by
 * default) and is COPY-ONLY: it can go into the clipboard or the phone's
 * share sheet, but never into a URL — the SMS and WhatsApp links carry only
 * the summary, because link text ends up in browser history, server logs and
 * the app's URL previews.
 */

export const ASK_FAMILY_MAX_REASONS = 2;

export function buildAskFamilySummary(opts: {
  lang: Lang;
  resultTitle: string;
  reasons: string[];
  link: string;
}): string {
  const ui = getDict(opts.lang).ui;
  const top = opts.reasons
    // Drop a reason's own final period so the sentence's period isn't doubled.
    .map((r) => r.trim().replace(/[.。]+$/, ""))
    .filter(Boolean)
    .slice(0, ASK_FAMILY_MAX_REASONS)
    .join("; ");
  const template = top ? ui.askFamilyText : ui.askFamilyTextNoReasons;
  return template
    .replace("{result}", opts.resultTitle)
    .replace("{reasons}", top)
    .replace("{link}", opts.link)
    .replace(/\s+/g, " ")
    .trim();
}

/** Summary + (optionally) the original message, for copy / share sheet only. */
export function withOriginalMessage(summary: string, message: string, label: string): string {
  const m = message.trim();
  if (!m) return summary;
  return `${summary}\n\n${label}\n${m}`;
}

/** SMS link — summary only, never the original message. */
export function smsHref(summary: string): string {
  return `sms:?body=${encodeURIComponent(summary)}`;
}

/** WhatsApp share link — summary only, never the original message. */
export function whatsappHref(summary: string): string {
  return `https://wa.me/?text=${encodeURIComponent(summary)}`;
}
