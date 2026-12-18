/**
 * npm run measure -- --set tests/data/messages.json [--model <id>] [--concurrency 4]
 *
 * Runs every item of a dataset through the real check flow (model reading +
 * evidence + verdict) and writes:
 *   results/measure-<set>-<model>-<timestamp>.json   (per-item rows + summary)
 *   results/measure-<set>-<model>-<timestamp>.md     (markdown summary)
 * Never prints or stores anything beyond the dataset's own text and ids.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { loadEnvLocal } from "../src/lib/env.ts";
import { DEFAULT_MODEL, fireworksClient, MISSING_KEY_MESSAGE, type ChatClient } from "../src/lib/read.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import type { VerdictLevel } from "../src/lib/verdict.ts";

// Cost is measured, not estimated: Fireworks Nexus returns usage.cost (USD)
// on every response, and we sum it per check. No price table is needed.

export type MeasureItem = {
  id: string;
  text: string;
  label: string;
  /** Optional dataset field: "reported" | "illustrative" | "template" | "official_sample" ... */
  example_kind?: string;
};

export type MeasureRow = {
  id: string;
  label: string;
  example_kind: string;
  level: VerdictLevel;
  reasons: string[];
  partial: boolean;
  reading_ms: number | null;
  total_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  /** Sum of usage.cost over this check's model calls; null if never reported. */
  cost_usd: number | null;
  /** Model(s) Nexus "auto" chose for this check (the response's "model" field). */
  models: string[];
  /** Model calls made by the reading step (1 = first answer used, 2 = retried). */
  reading_attempts: number;
  /** True when the reading step failed after its retry (verdict from rules only). */
  reading_failed: boolean;
};

export type MeasureSummary = {
  set: string;
  total: number;
  scams: number;
  legit: number;
  scams_detected: number;
  scams_high_or_reported: number;
  legit_false_alarms: number;
  legit_high_or_reported: number;
  median_total_ms: number;
  p90_total_ms: number;
  p95_total_ms: number;
  median_model_ms: number | null;
  p90_model_ms: number | null;
  avg_prompt_tokens: number;
  avg_completion_tokens: number;
  /** Mean measured cost per check (usage.cost), over checks that reported one. */
  cost_per_check_usd: number | null;
  total_cost_usd: number | null;
  /** How often Nexus "auto" chose each model, over all reading calls. */
  model_counts: Record<string, number>;
  /** Checks whose first reading answer was unusable and needed the retry. */
  reading_retries: number;
  /** Checks where the reading still failed after the retry. */
  reading_failures: number;
  misses: string[];
  false_alarms: string[];
  /** Per example_kind breakdown (e.g. reported-only scam messages). */
  by_kind: Record<
    string,
    {
      total: number;
      scams: number;
      scams_detected: number;
      scams_high_or_reported: number;
      legit: number;
      legit_false_alarms: number;
    }
  >;
};

const DETECTED: VerdictLevel[] = ["reported", "high_risk", "careful"];
const HIGH: VerdictLevel[] = ["reported", "high_risk"];

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

export function summarize(rows: MeasureRow[], setLabel: string): MeasureSummary {
  const scams = rows.filter((r) => r.label === "scam");
  const legit = rows.filter((r) => r.label === "legit");
  const totals = rows.map((r) => r.total_ms).sort((a, b) => a - b);
  const modelTimes = rows
    .map((r) => r.reading_ms)
    .filter((v): v is number => typeof v === "number")
    .sort((a, b) => a - b);
  const avgPrompt = rows.length
    ? rows.reduce((n, r) => n + r.prompt_tokens, 0) / rows.length
    : 0;
  const avgCompletion = rows.length
    ? rows.reduce((n, r) => n + r.completion_tokens, 0) / rows.length
    : 0;
  const costs = rows.map((r) => r.cost_usd).filter((v): v is number => typeof v === "number");
  const totalCost = costs.length ? costs.reduce((a, b) => a + b, 0) : null;
  const model_counts: Record<string, number> = {};
  for (const r of rows) for (const m of r.models) model_counts[m] = (model_counts[m] ?? 0) + 1;

  const by_kind: MeasureSummary["by_kind"] = {};
  for (const r of rows) {
    const k = r.example_kind || "unspecified";
    const bucket = (by_kind[k] ??= {
      total: 0,
      scams: 0,
      scams_detected: 0,
      scams_high_or_reported: 0,
      legit: 0,
      legit_false_alarms: 0,
    });
    bucket.total++;
    if (r.label === "scam") {
      bucket.scams++;
      if (DETECTED.includes(r.level)) bucket.scams_detected++;
      if (HIGH.includes(r.level)) bucket.scams_high_or_reported++;
    } else if (r.label === "legit") {
      bucket.legit++;
      if (r.level !== "no_signs") bucket.legit_false_alarms++;
    }
  }

  return {
    set: setLabel,
    total: rows.length,
    scams: scams.length,
    legit: legit.length,
    scams_detected: scams.filter((r) => DETECTED.includes(r.level)).length,
    scams_high_or_reported: scams.filter((r) => HIGH.includes(r.level)).length,
    legit_false_alarms: legit.filter((r) => r.level !== "no_signs").length,
    legit_high_or_reported: legit.filter((r) => HIGH.includes(r.level)).length,
    median_total_ms: median(totals),
    p90_total_ms: percentile(totals, 90),
    p95_total_ms: percentile(totals, 95),
    median_model_ms: modelTimes.length ? median(modelTimes) : null,
    p90_model_ms: modelTimes.length ? percentile(modelTimes, 90) : null,
    avg_prompt_tokens: Math.round(avgPrompt),
    avg_completion_tokens: Math.round(avgCompletion),
    cost_per_check_usd: totalCost === null ? null : totalCost / costs.length,
    total_cost_usd: totalCost,
    model_counts,
    reading_retries: rows.filter((r) => r.reading_attempts > 1).length,
    reading_failures: rows.filter((r) => r.reading_failed).length,
    misses: scams.filter((r) => r.level === "no_signs").map((r) => r.id),
    false_alarms: legit.filter((r) => r.level !== "no_signs").map((r) => r.id),
    by_kind,
  };
}

export function renderMarkdown(summary: MeasureSummary, model: string, timestamp: string): string {
  const costLine =
    summary.cost_per_check_usd === null || summary.total_cost_usd === null
      ? "not reported by the API"
      : `$${summary.cost_per_check_usd.toFixed(6)} per check, $${summary.total_cost_usd.toFixed(4)} total (measured usage.cost)`;
  const modelLines = Object.entries(summary.model_counts)
    .sort((a, b) => b[1] - a[1])
    .map(([m, n]) => `- \`${m}\`: ${n}`);
  const lines = [
    `# Measurement: ${summary.set}`,
    "",
    `- Model requested: \`${model}\``,
    `- Time: ${timestamp}`,
    `- Items: ${summary.total} (${summary.scams} scam, ${summary.legit} legit)`,
    "",
    "## Detection",
    "",
    `- Scams detected (reported / high_risk / careful): **${summary.scams_detected} / ${summary.scams}**`,
    `- Scams at high_risk or reported: **${summary.scams_high_or_reported} / ${summary.scams}**`,
    `- False alarms on legit (anything other than no_signs): **${summary.legit_false_alarms} / ${summary.legit}**`,
    `- Legit at high_risk or reported: **${summary.legit_high_or_reported} / ${summary.legit}**`,
    "",
    "## Time",
    "",
    `- Total time: median ${summary.median_total_ms} ms, p90 ${summary.p90_total_ms} ms, p95 ${summary.p95_total_ms} ms`,
    `- Model time: ${summary.median_model_ms === null ? "n/a" : `median ${summary.median_model_ms} ms, p90 ${summary.p90_model_ms} ms`}`,
    "",
    "## Models chosen by the router (reading calls)",
    "",
    ...(modelLines.length ? modelLines : ["- none reported"]),
    "",
    "## Reading reliability",
    "",
    `- Needed the retry: ${summary.reading_retries} / ${summary.total}`,
    `- Failed after retry (rules-only verdict): ${summary.reading_failures} / ${summary.total}`,
    "",
    "## Cost",
    "",
    `- Avg prompt tokens: ${summary.avg_prompt_tokens}, avg completion tokens: ${summary.avg_completion_tokens}`,
    `- Cost per check: ${costLine}`,
    "",
    "## By example kind",
    "",
    "| example_kind | items | scams | scams detected | scams high_risk+ | legit | legit false alarms |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...Object.entries(summary.by_kind).map(
      ([kind, b]) =>
        `| ${kind} | ${b.total} | ${b.scams} | ${b.scams_detected} | ${b.scams_high_or_reported} | ${b.legit} | ${b.legit_false_alarms} |`,
    ),
    "",
    "## Misses (scams called no_signs)",
    "",
    summary.misses.length ? summary.misses.map((id) => `- ${id}`).join("\n") : "- none",
    "",
    "## False alarms (legit flagged)",
    "",
    summary.false_alarms.length ? summary.false_alarms.map((id) => `- ${id}`).join("\n") : "- none",
    "",
  ];
  return lines.join("\n");
}

export async function runMeasurement(
  items: MeasureItem[],
  deps: { client: ChatClient; model: string; concurrency?: number },
): Promise<MeasureRow[]> {
  const concurrency = Math.max(1, Math.min(deps.concurrency ?? 4, items.length || 1));
  const rows: MeasureRow[] = new Array(items.length);
  let next = 0;

  async function measureOne(item: MeasureItem): Promise<MeasureRow> {
    let prompt = 0;
    let completion = 0;
    let cost: number | null = null;
    let calls = 0;
    const models: string[] = [];
    const wrapped: ChatClient = async (body) => {
      calls++;
      const res = await deps.client(body);
      if (res.ok && res.usage) {
        prompt += res.usage.prompt_tokens;
        completion += res.usage.completion_tokens;
        if (typeof res.usage.cost === "number") cost = (cost ?? 0) + res.usage.cost;
      }
      if (res.ok && res.model) models.push(res.model);
      return res;
    };
    const outcome = await runCheck(
      { text: item.text, lang: "en" },
      { client: wrapped, model: deps.model },
    );
    if (outcome.status !== 200) {
      return {
        id: item.id,
        label: item.label,
        example_kind: item.example_kind ?? "unspecified",
        level: "no_signs",
        reasons: [`error:${outcome.status}`],
        partial: true,
        reading_ms: null,
        total_ms: 0,
        prompt_tokens: prompt,
        completion_tokens: completion,
        cost_usd: cost,
        models,
        reading_attempts: calls,
        reading_failed: true,
      };
    }
    const b = outcome.body;
    return {
      id: item.id,
      label: item.label,
      example_kind: item.example_kind ?? "unspecified",
      level: b.verdict.level,
      reasons: b.verdict.reasons.map((r) => r.rule),
      partial: b.verdict.partial,
      reading_ms: b.timings.reading_ms,
      total_ms: b.timings.total_ms,
      prompt_tokens: prompt,
      completion_tokens: completion,
      cost_usd: cost,
      models,
      reading_attempts: calls,
      reading_failed: b.verdict.partial,
    };
  }

  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      rows[i] = await measureOne(items[i]);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return rows;
}

function parseArgs(argv: string[]): {
  set?: string;
  model?: string;
  concurrency: number;
  onlyKind?: string;
} {
  const out: { set?: string; model?: string; concurrency: number; onlyKind?: string } = {
    concurrency: 4,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--set") out.set = argv[++i];
    else if (a === "--model") out.model = argv[++i];
    else if (a === "--concurrency") out.concurrency = Number(argv[++i]) || 4;
    else if (a === "--only-kind") out.onlyKind = argv[++i];
  }
  return out;
}

async function main() {
  loadEnvLocal();
  const args = parseArgs(process.argv.slice(2));
  if (!args.set) {
    console.error(
      "Usage: npm run measure -- --set <dataset.json> [--model <id>] [--concurrency 4] [--only-kind <kind>]",
    );
    process.exit(1);
  }
  const apiKey = process.env.FIREWORKS_API_KEY;
  if (!apiKey) {
    console.error(MISSING_KEY_MESSAGE);
    process.exit(1);
  }
  const model = args.model || process.env.FIREWORKS_MODEL || DEFAULT_MODEL;
  const setPath = path.resolve(process.cwd(), args.set);
  let items: MeasureItem[] = JSON.parse(readFileSync(setPath, "utf-8"));
  if (args.onlyKind) {
    items = items.filter((it) => it.example_kind === args.onlyKind);
    if (items.length === 0) {
      console.error(`No items with example_kind "${args.onlyKind}" in ${args.set}`);
      process.exit(1);
    }
  }
  const setLabel =
    path.basename(setPath).replace(/\.json$/i, "") +
    (args.onlyKind ? `-only-${args.onlyKind}` : "");

  const rows = await runMeasurement(items, {
    client: fireworksClient(apiKey),
    model,
    concurrency: args.concurrency,
  });
  const summary = summarize(rows, setLabel);
  const timestamp = new Date().toISOString();
  const modelSlug = model.replace(/[^a-z0-9._-]+/gi, "_");
  const stamp = timestamp.replace(/[:.]/g, "-");
  const outDir = path.resolve(process.cwd(), "results");
  mkdirSync(outDir, { recursive: true });
  const base = path.join(outDir, `measure-${setLabel}-${modelSlug}-${stamp}`);
  writeFileSync(
    `${base}.json`,
    JSON.stringify(
      { meta: { set: setLabel, model, timestamp, only_kind: args.onlyKind ?? null }, rows, summary },
      null,
      2,
    ),
  );
  writeFileSync(`${base}.md`, renderMarkdown(summary, model, timestamp));
  console.log(renderMarkdown(summary, model, timestamp));
  console.log(`Wrote ${base}.json and ${base}.md`);
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
