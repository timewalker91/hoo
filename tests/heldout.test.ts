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
