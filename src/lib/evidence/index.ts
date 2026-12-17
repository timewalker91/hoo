import type { Reading } from "../schema.ts";
import { checkDomains, collectDomains, type DomainDeps } from "./domain.ts";
import { checkDfpi, loadDfpiSnapshot, type DfpiEntry } from "./dfpi.ts";
import { detectPatterns } from "./patterns.ts";
import type { EvidenceResult } from "./types.ts";

export type { EvidenceResult, EvidenceStatus } from "./types.ts";

export type GatherDeps = DomainDeps & {
  /** Override the DFPI snapshot (tests); defaults to data/dfpi-snapshot.json. */
  dfpiSnapshot?: DfpiEntry[];
};

/**
 * Run all evidence checks in parallel:
 *  1. domain age via RDAP (for domains in the reading AND in the raw text)
 *  2. deterministic pattern detectors on the raw text
 *  3. California DFPI Crypto Scam Tracker snapshot lookup
 * One failing check never blocks the others (Promise.allSettled).
 */
export async function gatherEvidence(
  text: string,
  reading: Pick<Reading, "urls">,
  deps: GatherDeps = {},
): Promise<{ results: EvidenceResult[]; ms: number }> {
  const started = Date.now();
  const domains = collectDomains(text, reading.urls);
  const snapshot = deps.dfpiSnapshot ?? loadDfpiSnapshot();

  const settled = await Promise.allSettled([
    checkDomains(domains, deps),
    Promise.resolve().then(() => detectPatterns(text)),
    Promise.resolve().then(() => checkDfpi(text, reading, snapshot)),
  ]);

  const results: EvidenceResult[] = [];
  for (const outcome of settled) {
    if (outcome.status === "fulfilled") results.push(...outcome.value);
  }
  return { results, ms: Date.now() - started };
}
