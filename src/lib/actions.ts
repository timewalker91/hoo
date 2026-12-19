import { actionsFor, getDict, type Lang, type UiKey } from "./i18n.ts";
import type { VerdictLevel } from "./verdict.ts";
import { callFixedLines } from "./call.ts";

/**
 * "What to do now", tailored to who the message claims to be. The base lists
 * stay in i18n.ts; this swaps the one "who to contact" line for the right
 * one and removes duplicates (a Medicare caller must not be told to call the
 * bank, and a call result already says to call the number on the card or the
 * agency's website).
 */

export type ActionCategory = "government" | "bank" | "tech" | "relationship" | "general";

/** Government, benefits, police, courts, embassies (en / zh / es). Presentation only, never the verdict. */
const GOVERNMENT_RE =
  /\b(?:irs|internal revenue|social security|ssa|medicare|medicaid|government|federal|police|sheriff|marshal|court|embassy|consulate|immigration|dmv|treasury|seguro social|polic[ií]a|embajada|consulado|inmigraci[oó]n|gobierno)\b|社保|社会安全|医保|税务|国税|公安|警察|法院|检察院|大使馆|领事馆|移民局|政府/i;

export function actionCategory(scamType: string, text: string): ActionCategory {
  if (scamType === "tech_support") return "tech";
  if (scamType === "romance" || scamType === "pig_butchering" || scamType === "crypto_recovery") {
    return "relationship";
  }
  if (scamType === "bank_impersonation") return "bank";
  if (GOVERNMENT_RE.test(text)) return "government";
  return "general";
}

/** The "who to contact" line(s) for high-risk and reported results. */
const HIGH_CONTACT: Record<ActionCategory, UiKey[]> = {
  government: ["actGovernment"],
  bank: ["actBank"],
  tech: ["actTechPopups", "actTechShutdown"],
  relationship: ["actTalkTrusted"],
  general: ["actBank"],
};

/** The "who to contact" line for "be careful" results. */
const CAREFUL_CONTACT: Record<ActionCategory, UiKey> = {
  government: "actGovernment",
  bank: "actBank",
  tech: "actTechPopups",
  relationship: "actNoMoneyStrangers",
  general: "actContactTrusted",
};

/** Lines a phone-call result already covers with its fixed caller-ID lines. */
const COVERED_BY_CALL_LINES = new Set<UiKey>(["actGovernment", "actBank"]);

export function buildActions(opts: {
  lang: Lang;
  level: VerdictLevel;
  scamType: string;
  text: string;
  isCall: boolean;
}): string[] {
  const { lang, level, scamType, text, isCall } = opts;
  const ui = getDict(lang).ui;
  const base = actionsFor(lang, level);
  const category = actionCategory(scamType, text);
  const keep = (k: UiKey) => !(isCall && COVERED_BY_CALL_LINES.has(k));

  let lines: string[];
  if (level === "reported" || level === "high_risk") {
    // base: [stop, bank, report, aarp] -> [stop, <contact lines>, report, aarp].
    // Romance / investment results say "stop" in one merged line that also
    // covers "even if they say it's the last payment" (no second stop line).
    const stopLine = category === "relationship" ? ui.actStopSending : base[0];
    lines = [stopLine, ...HIGH_CONTACT[category].filter(keep).map((k) => ui[k]), ...base.slice(2)];
  } else if (level === "careful") {
    // base: [no-click, contact-trusted, ask-trusted]
    const k = CAREFUL_CONTACT[category];
    lines = [base[0], ...(keep(k) ? [ui[k]] : []), base[2]];
  } else {
    lines = [...base];
  }

  const all = [...(isCall ? callFixedLines(lang) : []), ...lines];
  return [...new Set(all)];
}
