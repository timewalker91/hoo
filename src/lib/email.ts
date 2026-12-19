import type { EvidenceResult } from "./evidence/types.ts";
import { collectDomains, registrableDomain } from "./evidence/domain.ts";

/**
 * Email mode: parse a pasted email (From, Reply-To, links) and run two
 * conservative, code-only sender checks. Nothing is stored or logged.
 */

export type ParsedEmail = {
  fromName: string | null;
  fromAddress: string | null;
  /** Full domain of the sender address (e.g. "mail.example.com"). */
  fromDomain: string | null;
  replyToAddress: string | null;
  replyToDomain: string | null;
  subject: string | null;
  /** Registrable domains of links/hostnames in the body (not the headers). */
  linkDomains: string[];
  /** The body without the header lines we recognized. */
  body: string;
};

/** Free consumer mail providers: an official company or agency never sends from these. */
export const FREE_MAIL_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "ymail.com",
  "aol.com",
  "icloud.com",
  "me.com",
  "mac.com",
] as const;

const ADDRESS_RE = /([A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,24})/i;
const HEADER_RE = /^\s*(from|reply-to|reply to|subject)\s*:\s*(.*)$/i;
// "Name <addr@domain>" on its own line (Gmail / Outlook copy without "From:").
const BARE_SENDER_RE = /^\s*"?([^"<>\n]*?)"?\s*<\s*([^<>\s@]+@[^<>\s]+)\s*>\s*$/;

/** Split "Name <addr>", "\"Name\" <addr>", "addr (Name)" or "addr". */
export function parseAddressField(value: string): { name: string | null; address: string | null } {
  const v = value.trim();
  const angle = v.match(/^"?([^"<]*?)"?\s*<\s*([^>]+?)\s*>/);
  if (angle) {
    const addr = angle[2].match(ADDRESS_RE)?.[1] ?? null;
    const name = angle[1].trim() || null;
    return { name, address: addr ? addr.toLowerCase() : null };
  }
  const addr = v.match(ADDRESS_RE)?.[1] ?? null;
  const paren = v.match(/\(([^)]+)\)/);
  return {
    name: paren ? paren[1].trim() : null,
    address: addr ? addr.toLowerCase() : null,
  };
}

function domainOf(address: string | null): string | null {
  if (!address) return null;
  const at = address.lastIndexOf("@");
  return at >= 0 ? address.slice(at + 1).toLowerCase().replace(/\.$/, "") : null;
}

/** Only the first ~25 lines are searched for headers; bodies can quote "From:" lines. */
const HEADER_SCAN_LINES = 25;

export function parseEmail(raw: string): ParsedEmail {
  const lines = raw.split(/\r?\n/);
  let fromName: string | null = null;
  let fromAddress: string | null = null;
  let replyToAddress: string | null = null;
  let subject: string | null = null;
  const headerLineIdx = new Set<number>();

  for (let i = 0; i < Math.min(lines.length, HEADER_SCAN_LINES); i++) {
    const m = lines[i].match(HEADER_RE);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === "from" && fromAddress === null) {
      const p = parseAddressField(m[2]);
      if (p.address) {
        fromName = p.name;
        fromAddress = p.address;
        headerLineIdx.add(i);
      }
    } else if ((key === "reply-to" || key === "reply to") && replyToAddress === null) {
      const p = parseAddressField(m[2]);
      if (p.address) {
        replyToAddress = p.address;
        headerLineIdx.add(i);
      }
    } else if (key === "subject" && subject === null) {
      subject = m[2].trim() || null;
      headerLineIdx.add(i);
    }
  }

  // No "From:" line: accept a bare "Name <addr>" line near the top.
  if (fromAddress === null) {
    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      const m = lines[i].match(BARE_SENDER_RE);
      if (m) {
        fromName = m[1].trim() || null;
        fromAddress = m[2].toLowerCase();
        headerLineIdx.add(i);
        break;
      }
    }
  }

  const body = lines.filter((_, i) => !headerLineIdx.has(i)).join("\n");
  // Link domains: hostnames in the body, minus email addresses' domains.
  const bodyWithoutAddresses = body.replace(new RegExp(ADDRESS_RE.source, "gi"), " ");
  const linkDomains = collectDomains(bodyWithoutAddresses, []);

  return {
    fromName,
    fromAddress,
    fromDomain: domainOf(fromAddress),
    replyToAddress,
    replyToDomain: domainOf(replyToAddress),
    subject,
    linkDomains,
    body,
  };
}

export function isFreeMailDomain(domain: string | null): boolean {
  if (!domain) return false;
  return (FREE_MAIL_DOMAINS as readonly string[]).includes(registrableDomain(domain));
}

/**
 * Words that mean "I am a company, bank or government agency". Checked only in
 * the sender's display name, the subject and the signature (last lines), never
 * the whole body: a friend's personal email that mentions "the bank" must not
 * trigger this.
 */
const ORG_WORDS_RE =
  /\b(bank|credit union|irs|internal revenue service|social security|medicare|medicaid|treasury|government|administration|agency|police|sheriff|dmv|post office|customer (?:support|service|care)|support team|security team|billing (?:team|department)|help ?desk|account services|fraud (?:department|team|prevention)|llc|corporation)\b/i;

/**
 * Brand and agency names. Only checked in the display name and subject:
 * in a personal signature they collide with ordinary words and first names
 * ("catch-ups"). Ambiguous brand names that are also first names (Chase)
 * are left out; "Chase Bank" is still caught by the word "bank".
 */
const BRAND_RE =
  /\b(paypal|venmo|zelle|cash app|amazon|apple|microsoft|google|netflix|geek squad|norton|mcafee|coinbase|binance|wells fargo|citibank|bank of america|capital one|usps|ups|fedex|dhl|department of [a-z]+|federal [a-z]+)\b/i;

function signatureLines(body: string): string {
  const nonEmpty = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  // Signature lines are short ("Valley Bank Security Team"); a long last line
  // is body text, not a sign-off.
  return nonEmpty
    .slice(-3)
    .filter((l) => l.length <= 50)
    .join("\n");
}

export function findOrgClaim(email: ParsedEmail): string | null {
  for (const field of [email.fromName, email.subject]) {
    if (!field) continue;
    const m = field.match(BRAND_RE) ?? field.match(ORG_WORDS_RE);
    if (m) return m[0];
  }
  const sig = signatureLines(email.body).match(ORG_WORDS_RE);
  return sig ? sig[0] : null;
}

/** The two code-only sender checks. Conservative: each needs a parsed From address. */
export function emailChecks(email: ParsedEmail): EvidenceResult[] {
  const out: EvidenceResult[] = [];
  if (!email.fromDomain) return out;

  if (
    email.replyToDomain &&
    registrableDomain(email.replyToDomain) !== registrableDomain(email.fromDomain)
  ) {
    out.push({
      check: "email:reply_to_mismatch",
      status: "flag",
      detail: `Replies go to ${registrableDomain(email.replyToDomain)}, not the sender's domain ${registrableDomain(email.fromDomain)}`,
      source: "Rule: email headers (From vs Reply-To)",
      ms: 0,
    });
  }

  if (isFreeMailDomain(email.fromDomain)) {
    const claim = findOrgClaim(email);
    if (claim) {
      out.push({
        check: "email:free_mail_claims_org",
        status: "flag",
        detail: `Claims to be "${claim}" but was sent from a free personal mail address (${registrableDomain(email.fromDomain)})`,
        source: "Rule: email sender domain",
        ms: 0,
        matched: claim,
      });
    }
  }
  return out;
}

/**
 * Auto-detect an email paste (11a): the same header rule the parser uses —
 * a "From:" or "Reply-To:" line, or a "Name <addr>" line, among the first
 * 25 lines. A "From:" line quoted deep in a thread doesn't count.
 */
export function looksLikeEmail(raw: string): boolean {
  const lines = raw.split(/\r?\n/);
  for (let i = 0; i < Math.min(lines.length, HEADER_SCAN_LINES); i++) {
    const line = lines[i];
    const m = line.match(HEADER_RE);
    if (m && (m[1].toLowerCase() === "from" || m[1].toLowerCase() === "reply-to" || m[1].toLowerCase() === "reply to")) {
      if (m[2].trim().length > 0) return true;
    }
    if (BARE_SENDER_RE.test(line)) return true;
  }
  return false;
}
