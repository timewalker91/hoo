import { readFileSync } from "node:fs";
import path from "node:path";
import type { Reading } from "../schema.ts";
import { collectDomains, registrableDomain } from "./domain.ts";
import type { EvidenceResult } from "./types.ts";

/**
 * Lookup against a local snapshot of the California DFPI Crypto Scam Tracker
 * (https://dfpi.ca.gov/crypto-scams/).
 *
 * The snapshot file is data/dfpi-snapshot.json. Entries are added BY HAND from
 * the official tracker — never invented.
 *
 * Note: the tracker lists consumer complaints that DFPI has not verified, so
 * matches are worded as "Listed in California DFPI's Crypto Scam Tracker
 * (from consumer complaints)" — a listing, not a finding of guilt.
 */
export type DfpiEntry = {
  name: string;
  domains: string[];
  scam_type: string;
  url: string;
  captured_on: string;
};

const DEFAULT_SNAPSHOT_PATH = path.resolve(process.cwd(), "data/dfpi-snapshot.json");

export function loadDfpiSnapshot(snapshotPath: string = DEFAULT_SNAPSHOT_PATH): DfpiEntry[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(snapshotPath, "utf-8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is DfpiEntry =>
        !!e &&
        typeof e === "object" &&
        typeof (e as DfpiEntry).name === "string" &&
        Array.isArray((e as DfpiEntry).domains) &&
        typeof (e as DfpiEntry).url === "string",
    );
  } catch {
    return [];
  }
}

export function checkDfpi(
  text: string,
  reading: Pick<Reading, "urls">,
  snapshot: DfpiEntry[],
): EvidenceResult[] {
  if (snapshot.length === 0) return [];
  const domains = new Set(collectDomains(text, reading.urls));
  const lowerText = text.toLowerCase();
  const results: EvidenceResult[] = [];
  for (const entry of snapshot) {
    const domainHit = entry.domains.some((d) =>
      domains.has(registrableDomain(d.trim())),
    );
    const nameHit =
      entry.name.trim().length >= 3 &&
      lowerText.includes(entry.name.trim().toLowerCase());
    if (!domainHit && !nameHit) continue;
    results.push({
      check: `dfpi_tracker:${entry.name}`,
      status: "flag",
      detail: `Listed in California DFPI's Crypto Scam Tracker (from consumer complaints): "${entry.name}" (${entry.scam_type})`,
      source: entry.url,
      ms: 0,
    });
  }
  return results;
}
