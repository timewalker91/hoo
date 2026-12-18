import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The held-out set: 53 published messages collected from government and
 * consumer-protection sources (IC3, FCC, FTC, CFTC, banks, USPS). It exists
 * only for measurement — do not tune rules or prompts against it.
 */
type HeldoutItem = {
  id: string;
  text: string;
  label: "scam" | "legit";
  scam_type: string;
  stage: string | null;
  source_url: string;
  source_name: string;
  verbatim: boolean;
  channel: string;
  example_kind: string;
  note: string;
};

const items: HeldoutItem[] = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "data/heldout.json"), "utf-8"),
);

describe("held-out set (tests/data/heldout.json)", () => {
  it("has 53 items", () => {
    expect(items).toHaveLength(53);
  });

  it("has unique ids", () => {
    const ids = items.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has all required fields present and non-empty", () => {
    for (const m of items) {
      expect(typeof m.id, `${m.id}.id`).toBe("string");
      expect(m.id.length, `${m.id}.id`).toBeGreaterThan(0);
      expect(typeof m.text, `${m.id}.text`).toBe("string");
      expect(m.text.trim().length, `${m.id}.text`).toBeGreaterThan(0);
      expect(["scam", "legit"], `${m.id}.label`).toContain(m.label);
      // scam_type/stage are null for legit items; scam items must name a type.
      if (m.label === "scam") {
        expect(typeof m.scam_type, `${m.id}.scam_type`).toBe("string");
        expect((m.scam_type ?? "").trim().length, `${m.id}.scam_type`).toBeGreaterThan(0);
      } else {
        expect(m.scam_type === null || typeof m.scam_type === "string", `${m.id}.scam_type`).toBe(true);
      }
      expect(typeof m.source_name, `${m.id}.source_name`).toBe("string");
      expect(m.source_name.trim().length, `${m.id}.source_name`).toBeGreaterThan(0);
      expect(m.source_url, `${m.id}.source_url`).toMatch(/^https?:\/\//);
      expect(typeof m.channel, `${m.id}.channel`).toBe("string");
      expect(typeof m.example_kind, `${m.id}.example_kind`).toBe("string");
      expect(m.example_kind.trim().length, `${m.id}.example_kind`).toBeGreaterThan(0);
      expect(m.note === null || typeof m.note === "string", `${m.id}.note`).toBe(true);
    }
  });

  it("is marked verbatim for every item", () => {
    for (const m of items) {
      expect(m.verbatim, `${m.id}.verbatim`).toBe(true);
    }
  });

  it("has both scam and legit items, and known example kinds", () => {
    expect(items.filter((m) => m.label === "scam").length).toBeGreaterThan(0);
    expect(items.filter((m) => m.label === "legit").length).toBeGreaterThan(0);
    for (const m of items) {
      expect(["reported", "illustrative", "template", "official_sample"]).toContain(m.example_kind);
    }
  });
});

/**
 * Held-out v2: 50 fresh published messages (no overlap with v1 or the dev
 * set), collected after the v1 false-alarm fix. Measured once, after the
 * verdict logic was final. Same schema as v1. Never tune against it.
 */
const v2: HeldoutItem[] = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "data/heldout-v2.json"), "utf-8"),
);

describe("held-out set v2 (tests/data/heldout-v2.json)", () => {
  it("has 50 items: 26 scam, 24 legit", () => {
    expect(v2).toHaveLength(50);
    expect(v2.filter((m) => m.label === "scam")).toHaveLength(26);
    expect(v2.filter((m) => m.label === "legit")).toHaveLength(24);
  });

  it("has unique ids that don't collide with v1", () => {
    const ids = v2.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    const v1ids = new Set(items.map((m) => m.id));
    for (const id of ids) expect(v1ids.has(id), id).toBe(false);
  });

  it("uses the same schema as v1", () => {
    const keys = Object.keys(items[0]).sort();
    for (const m of v2) {
      expect(Object.keys(m).sort(), m.id).toEqual(keys);
      expect(["scam", "legit"]).toContain(m.label);
      expect(m.source_url, m.id).toMatch(/^https?:\/\//);
      expect(m.verbatim, m.id).toBe(true);
      expect(["reported", "illustrative", "template", "official_sample"]).toContain(m.example_kind);
      expect(m.text.trim().length, m.id).toBeGreaterThan(0);
    }
  });

  it("shares no message text with v1", () => {
    const v1texts = new Set(items.map((m) => m.text.trim()));
    for (const m of v2) expect(v1texts.has(m.text.trim()), m.id).toBe(false);
  });
});
