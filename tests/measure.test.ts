import { describe, expect, it } from "vitest";
import {
  renderMarkdown,
  runMeasurement,
  summarize,
  type MeasureRow,
} from "../scripts/measure.ts";
import type { ChatClient } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";

function row(over: Partial<MeasureRow> & { id: string; label: string; level: MeasureRow["level"] }): MeasureRow {
  return {
    example_kind: "reported",
    reasons: [],
    partial: false,
    reading_ms: 500,
    total_ms: 1000,
    prompt_tokens: 300,
    completion_tokens: 100,
    cost_usd: 0.001,
    models: ["deepseek-v4p1-flash-1214-ultrafast"],
    reading_attempts: 1,
    reading_failed: false,
    ...over,
  };
}

describe("summarize", () => {
  const rows: MeasureRow[] = [
    row({ id: "S1", label: "scam", level: "high_risk", total_ms: 1000, reading_ms: 700 }),
    row({ id: "S2", label: "scam", level: "careful", total_ms: 2000, reading_ms: 1500 }),
    row({ id: "S3", label: "scam", level: "reported", total_ms: 3000, reading_ms: 2000 }),
    row({ id: "S4", label: "scam", level: "no_signs", total_ms: 4000, reading_ms: 3000 }),
    row({ id: "L1", label: "legit", level: "no_signs", total_ms: 500, reading_ms: 300 }),
    row({ id: "L2", label: "legit", level: "careful", total_ms: 1500, reading_ms: 900 }),
    row({ id: "L3", label: "legit", level: "high_risk", total_ms: 2500, reading_ms: 1800 }),
  ];

  it("counts detections, high-risk, false alarms, misses", () => {
    const s = summarize(rows, "testset");
    expect(s.total).toBe(7);
    expect(s.scams).toBe(4);
    expect(s.legit).toBe(3);
    expect(s.scams_detected).toBe(3); // high_risk, careful, reported
    expect(s.scams_high_or_reported).toBe(2); // high_risk, reported
    expect(s.legit_false_alarms).toBe(2); // careful, high_risk
    expect(s.legit_high_or_reported).toBe(1);
    expect(s.misses).toEqual(["S4"]);
    expect(s.false_alarms).toEqual(["L2", "L3"]);
  });

  it("breaks results down by example_kind", () => {
    const mixed: MeasureRow[] = [
      row({ id: "S1", label: "scam", example_kind: "reported", level: "high_risk" }),
      row({ id: "S2", label: "scam", example_kind: "reported", level: "no_signs" }),
      row({ id: "S3", label: "scam", example_kind: "illustrative", level: "careful" }),
      row({ id: "L1", label: "legit", example_kind: "official_sample", level: "no_signs" }),
    ];
    const s = summarize(mixed, "mixed");
    expect(s.by_kind.reported).toEqual({
      total: 2,
      scams: 2,
      scams_detected: 1,
      scams_high_or_reported: 1,
      legit: 0,
      legit_false_alarms: 0,
    });
    expect(s.by_kind.illustrative.scams_detected).toBe(1);
    expect(s.by_kind.official_sample).toEqual({
      total: 1,
      scams: 0,
      scams_detected: 0,
      scams_high_or_reported: 0,
      legit: 1,
      legit_false_alarms: 0,
    });
    const md = renderMarkdown(s, "model-x", "t");
    expect(md).toContain("By example kind");
    expect(md).toContain("| reported | 2 | 2 | 1 | 1 | 0 | 0 |");
  });

  it("computes median and p95 total time and median model time", () => {
    const s = summarize(rows, "testset");
    // totals sorted: 500,1000,1500,2000,2500,3000,4000 -> median 2000
    expect(s.median_total_ms).toBe(2000);
    // p95 nearest-rank: ceil(0.95*7)=7th -> 4000
    expect(s.p95_total_ms).toBe(4000);
    // p90 nearest-rank: ceil(0.9*7)=7th -> 4000
    expect(s.p90_total_ms).toBe(4000);
    // model times sorted: 300,700,900,1500,1800,2000,3000 -> median 1500, p90 3000
    expect(s.median_model_ms).toBe(1500);
    expect(s.p90_model_ms).toBe(3000);
  });

  it("handles an even count for the median", () => {
    const s = summarize(
      [
        row({ id: "a", label: "scam", level: "high_risk", total_ms: 1000 }),
        row({ id: "b", label: "scam", level: "high_risk", total_ms: 3000 }),
      ],
      "two",
    );
    expect(s.median_total_ms).toBe(2000);
  });

  it("sums measured cost (usage.cost) and counts models and retries", () => {
    const s = summarize(
      [
        row({ id: "a", label: "scam", level: "high_risk", cost_usd: 0.001, models: ["m1"] }),
        row({ id: "b", label: "scam", level: "high_risk", cost_usd: 0.003, models: ["m1", "m2"], reading_attempts: 2 }),
        row({ id: "c", label: "legit", level: "no_signs", cost_usd: null, models: [], reading_attempts: 2, reading_failed: true, partial: true }),
      ],
      "costs",
    );
    expect(s.total_cost_usd).toBeCloseTo(0.004, 12);
    expect(s.cost_per_check_usd).toBeCloseTo(0.002, 12); // over the 2 checks that reported cost
    expect(s.model_counts).toEqual({ m1: 2, m2: 1 });
    expect(s.reading_retries).toBe(2);
    expect(s.reading_failures).toBe(1);
    const md = renderMarkdown(s, "auto", "t");
    expect(md).toContain("measured usage.cost");
    expect(md).toContain("`m1`: 2");
    expect(md).toContain("Needed the retry: 2 / 3");
    expect(md).toContain("Failed after retry (rules-only verdict): 1 / 3");
  });

  it("says cost was not reported when no call returned usage.cost", () => {
    const s = summarize([row({ id: "a", label: "scam", level: "no_signs", cost_usd: null })], "nocost");
    expect(s.cost_per_check_usd).toBeNull();
    expect(renderMarkdown(s, "auto", "t")).toContain("not reported by the API");
  });
});

describe("runMeasurement with a fake client", () => {
  it("runs every item through the real check flow and collects tokens", async () => {
    resetRdapBootstrapCache();
    const fetchFn: FetchLike = async () => new Response("{}", { status: 404 });
    // Inject a client that returns a valid reading with usage.
    const client: ChatClient = async () => ({
      ok: true,
      content: JSON.stringify({
        scam_type: "gift_card",
        stage: "payment_request",
        red_flags: [{ quote: "gift cards", why: "asks for gift cards" }],
        money_requested: "$500",
        payment_method: "gift_card",
        urls: [],
        phones: [],
      }),
      usage: { prompt_tokens: 250, completion_tokens: 60, cost: 0.0005 },
      model: "deepseek-v4p1-flash-1214-ultrafast",
    });
    const items = [
      { id: "A", text: "Please buy gift cards for me", label: "scam" },
      { id: "B", text: "See you at dinner tonight", label: "legit" },
    ];
    // runCheck uses global fetch for RDAP; stub it to avoid network in tests.
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchFn as unknown as typeof fetch;
    try {
      const rows = await runMeasurement(items, { client, model: "fake-model", concurrency: 2 });
      expect(rows).toHaveLength(2);
      expect(rows[0].level).toBe("high_risk"); // gift_card pattern
      expect(rows[0].prompt_tokens).toBe(250);
      expect(rows[0].completion_tokens).toBe(60);
      expect(rows[0].cost_usd).toBeCloseTo(0.0005, 12);
      expect(rows[0].models).toEqual(["deepseek-v4p1-flash-1214-ultrafast"]);
      expect(rows[0].reading_attempts).toBe(1);
      expect(rows[0].reading_failed).toBe(false);
      expect(rows[0].reading_ms).not.toBeNull();
      expect(rows[1].label).toBe("legit");
      const s = summarize(rows, "tiny");
      expect(s.scams_detected).toBe(1);
      expect(s.false_alarms).toEqual(["B"]); // fake model claims gift_card for a dinner text
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("respects the concurrency limit", async () => {
    resetRdapBootstrapCache();
    let inFlight = 0;
    let peak = 0;
    const client: ChatClient = async () => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return {
        ok: true,
        content: JSON.stringify({
          scam_type: "none",
          stage: null,
          red_flags: [],
          money_requested: null,
          payment_method: "none",
          urls: [],
          phones: [],
        }),
      };
    };
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    try {
      const items = Array.from({ length: 6 }, (_, i) => ({ id: `I${i}`, text: "hello there", label: "legit" }));
      const rows = await runMeasurement(items, { client, model: "fake-model", concurrency: 2 });
      expect(rows).toHaveLength(6);
      expect(peak).toBeLessThanOrEqual(2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
