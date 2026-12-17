import type { EvidenceResult } from "./types.ts";

const RDAP_BASE = "https://rdap.org/domain/";
const TIMEOUT_MS = 2500;
const NEW_DOMAIN_DAYS = 90;

export type FetchLike = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

/** Domains and bare URLs mentioned anywhere in text. */
const DOMAIN_RE = /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,24})\b/gi;

export function extractDomainCandidates(text: string): string[] {
  return text.match(DOMAIN_RE) ?? [];
}

/**
 * Reduce a domain to its registrable domain using a simple last-two-labels
 * rule ("a.b.example" -> "b.example").
 *
 * LIMITATION: this is wrong for multi-part public suffixes like .co.uk
 * ("a.bbc.co.uk" -> "co.uk"). A full fix needs the Public Suffix List; for a
 * buildathon the simple rule is accepted, and it errs toward checking the
 * parent (which RDAP answers with "not found" -> unknown, never a false flag).
 */
export function registrableDomain(domain: string): string {
  const labels = domain.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length <= 2) return labels.join(".");
  return labels.slice(-2).join(".");
}

export type DomainDeps = {
  fetch?: FetchLike;
  now?: () => Date;
};

type RdapEvent = { eventAction?: string; eventDate?: string };
type RdapResponse = { events?: RdapEvent[] };

/**
 * Check domain age via RDAP (https://rdap.org/domain/<domain>, which redirects
 * to the right registry). Registered under 90 days ago = flag; older = ok;
 * not found or any error = unknown ("couldn't verify"), never a flag on its own.
 */
export async function checkDomainAge(
  domain: string,
  deps: DomainDeps = {},
): Promise<EvidenceResult> {
  const started = Date.now();
  const fetchFn = deps.fetch ?? fetch;
  const now = deps.now ?? (() => new Date());
  const check = `domain_age:${domain}`;
  const source = "RDAP registration date";
  const done = (status: EvidenceResult["status"], detail: string): EvidenceResult => ({
    check,
    status,
    detail,
    source,
    ms: Date.now() - started,
  });

  let res: Response;
  try {
    res = await fetchFn(`${RDAP_BASE}${encodeURIComponent(domain)}`, {
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return done("unknown", `Couldn't verify ${domain} (RDAP unreachable)`);
  }
  if (!res.ok) {
    return done("unknown", `Couldn't verify ${domain} (RDAP returned ${res.status})`);
  }
  let rdap: RdapResponse | null = null;
  try {
    rdap = (await res.json()) as RdapResponse;
  } catch {
    return done("unknown", `Couldn't verify ${domain} (bad RDAP response)`);
  }
  const registration = rdap.events?.find((e) => e.eventAction === "registration");
  if (!registration?.eventDate) {
    return done("unknown", `Couldn't verify ${domain} (no registration date)`);
  }
  const registeredAt = Date.parse(registration.eventDate);
  if (Number.isNaN(registeredAt)) {
    return done("unknown", `Couldn't verify ${domain} (unreadable registration date)`);
  }
  const ageDays = (now().getTime() - registeredAt) / 86_400_000;
  if (ageDays < 0) {
    return done("unknown", `Couldn't verify ${domain} (registration date is in the future)`);
  }
  const detail = `${domain} was registered ${registration.eventDate.slice(0, 10)} (${Math.floor(ageDays)} days ago)`;
  if (ageDays < NEW_DOMAIN_DAYS) {
    return done("flag", `${detail} — under ${NEW_DOMAIN_DAYS} days old`);
  }
  return done("ok", detail);
}

/** Pull the host out of a full URL ("https://www.foo.example/x?y" -> "www.foo.example"). */
export function hostnameOf(urlOrDomain: string): string {
  const trimmed = urlOrDomain.trim();
  try {
    return new URL(trimmed.includes("://") ? trimmed : `http://${trimmed}`).hostname;
  } catch {
    return trimmed;
  }
}

/** Collect every unique registrable domain from the raw text and the reading's urls. */
export function collectDomains(text: string, urls: string[]): string[] {
  const candidates = [...extractDomainCandidates(text), ...urls.map(hostnameOf)];
  const domains = new Set<string>();
  for (const c of candidates) {
    const d = registrableDomain(c.trim());
    if (d.includes(".") && !d.startsWith(".") && !d.endsWith(".")) {
      domains.add(d);
    }
  }
  return [...domains];
}

export async function checkDomains(
  domains: string[],
  deps: DomainDeps = {},
): Promise<EvidenceResult[]> {
  return Promise.allSettled(domains.map((d) => checkDomainAge(d, deps))).then(
    (settled) =>
      settled.map((r, i) =>
        r.status === "fulfilled"
          ? r.value
          : {
              check: `domain_age:${domains[i]}`,
              status: "unknown" as const,
              detail: `Couldn't verify ${domains[i]}`,
              source: "RDAP registration date",
              ms: 0,
            },
      ),
  );
}
