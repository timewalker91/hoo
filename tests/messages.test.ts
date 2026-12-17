import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

type Message = {
  id: string;
  text: string;
  label: "scam" | "legit";
  scam_type: string;
  stage: string;
  source: string;
};

const file = path.resolve(__dirname, "data/messages.json");
const messages: Message[] = JSON.parse(readFileSync(file, "utf-8"));

describe("test set (tests/data/messages.json)", () => {
  it("has 60 items", () => {
    expect(messages).toHaveLength(60);
  });

  it("has a 30/30 scam/legit split", () => {
    expect(messages.filter((m) => m.label === "scam")).toHaveLength(30);
    expect(messages.filter((m) => m.label === "legit")).toHaveLength(30);
  });

  it("has unique ids", () => {
    const ids = messages.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has all required fields, non-empty", () => {
    const required: (keyof Message)[] = [
      "id",
      "text",
      "label",
      "scam_type",
      "stage",
      "source",
    ];
    for (const m of messages) {
      for (const key of required) {
        expect(typeof m[key], `${m.id}.${key}`).toBe("string");
        expect(m[key].trim().length, `${m.id}.${key} empty`).toBeGreaterThan(0);
      }
    }
  });
});
