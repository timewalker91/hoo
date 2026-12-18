import type { EvidenceResult } from "./types.ts";

const IANA_BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json";
const TIMEOUT_MS = 2500;
const NEW_DOMAIN_DAYS = 90;

/** Descriptive User-Agent: rdap.org and registries reject Node's default "node" UA. */
export const USER_AGENT = "SecondLook/0.1 (scam-check demo)";

export type FetchLike = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

/** Domains and bare URLs mentioned anywhere in text. */
const DOMAIN_RE = /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,24})\b/gi;

export function extractDomainCandidates(text: string): string[] {
  // Drop the local part of email addresses first, so "first.last@mail.example"
  // yields only "mail.example", not "first.last".
  return text.replace(/[a-z0-9._%+-]+@/gi, " ").match(DOMAIN_RE) ?? [];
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

// ---- IANA RDAP bootstrap (tld -> registry RDAP base URL), cached in memory ----
type Bootstrap = Record<string, string>;
let bootstrapCache: Bootstrap | null = null;
let bootstrapInflight: Promise<Bootstrap | null> | null = null;

/** Test helper: clear the cached bootstrap so a fake fetch can serve it. */
export function resetRdapBootstrapCache(): void {
  bootstrapCache = null;
  bootstrapInflight = null;
}

async function loadBootstrap(fetchFn: FetchLike): Promise<Bootstrap | null> {
  if (bootstrapCache) return bootstrapCache;
  if (!bootstrapInflight) {
    bootstrapInflight = (async () => {
      try {
        const res = await fetchFn(IANA_BOOTSTRAP_URL, {
          headers: { "User-Agent": USER_AGENT },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!res.ok) return null;
        const json = (await res.json()) as { services?: [string[], string[]][] };
        const map: Bootstrap = {};
        for (const svc of json.services ?? []) {
          const tlds = svc[0] ?? [];
          const urls = svc[1] ?? [];
          if (urls.length === 0) continue;
          const base = urls[0].endsWith("/") ? urls[0] : `${urls[0]}/`;
          for (const tld of tlds) map[tld.toLowerCase()] = base;
        }
        if (Object.keys(map).length === 0) return null;
        bootstrapCache = map;
        return map;
      } catch {
        return null;
      } finally {
        bootstrapInflight = null;
      }
    })();
  }
  return bootstrapInflight;
}

/**
 * Check domain age by asking the TLD's registry RDAP server directly:
 *  1. load the IANA bootstrap (https://data.iana.org/rdap/dns.json), cached in memory
 *  2. find the registry base URL for the domain's TLD
 *  3. GET <base>domain/<name> (e.g. https://rdap.verisign.com/com/v1/domain/google.com)
 * Registered under 90 days ago = flag; older = ok; not found or any error =
 * unknown ("couldn't verify"), never a flag on its own.
 * Technical detail (HTTP status, "RDAP") goes in `source`, not `detail`.
 */
export async function checkDomainAge(
  domain: string,
  deps: DomainDeps = {},
): Promise<EvidenceResult> {
  const started = Date.now();
  const fetchFn = deps.fetch ?? fetch;
  const now = deps.now ?? (() => new Date());
  const check = `domain_age:${domain}`;
  const done = (
    status: EvidenceResult["status"],
    detail: string,
    source = "RDAP registration date",
  ): EvidenceResult => ({ check, status, detail, source, ms: Date.now() - started });

  const tld = domain.split(".").pop()?.toLowerCase() ?? "";
  const bootstrap = await loadBootstrap(fetchFn);
  if (!bootstrap) {
    return done(
      "unknown",
      `Couldn't check ${domain} right now`,
      "RDAP: registry list unavailable",
    );
  }
  const base = bootstrap[tld];
  if (!base) {
    return done(
      "unknown",
      `Couldn't check ${domain} right now`,
      "RDAP: no registry server listed for this domain",
    );
  }

  let res: Response;
  try {
    res = await fetchFn(`${base}domain/${encodeURIComponent(domain)}`, {
      redirect: "follow",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return done(
      "unknown",
      `Couldn't check ${domain} right now`,
      "RDAP: no response (timeout or network error)",
    );
  }
  if (res.status === 404) {
    return done("unknown", `No registration record found for ${domain}`, "RDAP: HTTP 404");
  }
  if (!res.ok) {
    return done("unknown", `Couldn't check ${domain} right now`, `RDAP: HTTP ${res.status}`);
  }
  let rdap: RdapResponse | null = null;
  try {
    rdap = (await res.json()) as RdapResponse;
  } catch {
    return done("unknown", `Couldn't check ${domain} right now`, "RDAP: unreadable response");
  }
  const registration = rdap.events?.find((e) => e.eventAction === "registration");
  if (!registration?.eventDate) {
    return done("unknown", `Couldn't check ${domain} right now`, "RDAP: no registration date");
  }
  const registeredAt = Date.parse(registration.eventDate);
  if (Number.isNaN(registeredAt)) {
    return done("unknown", `Couldn't check ${domain} right now`, "RDAP: unreadable registration date");
  }
  const ageDays = (now().getTime() - registeredAt) / 86_400_000;
  if (ageDays < 0) {
    return done("unknown", `Couldn't check ${domain} right now`, "RDAP: registration date in the future");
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
              detail: `Couldn't check ${domains[i]} right now`,
              source: "RDAP: check failed",
              ms: 0,
            },
      ),
  );
}
