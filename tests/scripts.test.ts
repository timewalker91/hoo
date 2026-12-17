import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ALL_STAGE_IDS, SCRIPTS, findStageIndex, getTracker } from "../src/lib/scripts.ts";

type Message = { id: string; text: string; label: "scam" | "legit"; scam_type: string; stage: string };
const messages: Message[] = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "data/messages.json"), "utf-8"),
);

describe("scam script tracker", () => {
  it("defines a script for every scam type except none/other", () => {
    expect(Object.keys(SCRIPTS).sort()).toEqual(
      [
        "bank_impersonation",
        "crypto_atm",
        "crypto_recovery",
        "fake_toll_delivery",
        "gift_card",
        "pig_butchering",
        "romance",
        "tech_support",
      ].sort(),
    );
    for (const script of Object.values(SCRIPTS)) {
      expect(script.stages.length).toBeGreaterThanOrEqual(2);
      for (const s of script.stages) {
        expect(s.label.length).toBeGreaterThan(0);
        expect(s.next.length).toBeGreaterThan(0);
      }
    }
  });

  it("orders pig-butchering stages as the script runs", () => {
    expect(SCRIPTS.pig_butchering.stages.map((s) => s.id)).toEqual([
      "wrong_number_opener",
      "friendship",
      "investment_app",
      "withdrawal_fee",
      "more_fees_or_recovery",
    ]);
  });

  it("maps exact stage ids to indices", () => {
    expect(findStageIndex("pig_butchering", "wrong_number_opener")).toBe(0);
    expect(findStageIndex("pig_butchering", "withdrawal_fee")).toBe(3);
    expect(findStageIndex("fake_toll_delivery", "link")).toBe(1);
    expect(findStageIndex("bank_impersonation", "code")).toBe(1);
    expect(findStageIndex("crypto_atm", "more_deposits")).toBe(1);
  });

  it("maps tolerant stage labels (case, spaces, hyphens, extra words)", () => {
    expect(findStageIndex("pig_butchering", "Withdrawal Fee")).toBe(3);
    expect(findStageIndex("pig_butchering", "withdrawal-fee")).toBe(3);
    expect(findStageIndex("pig_butchering", "withdrawal_fee_stage")).toBe(3);
    expect(findStageIndex("romance", "Courtship")).toBe(0);
    expect(findStageIndex("tech_support", "support_scam")).toBe(0);
    expect(findStageIndex("crypto_recovery", "recovery_offer")).toBe(0);
  });

  it("maps every model stage label in the scam test set", () => {
    const scams = messages.filter((m) => m.label === "scam");
    for (const m of scams) {
      const tracker = getTracker(m.scam_type, m.stage);
      expect(tracker, `${m.id} ${m.scam_type}/${m.stage}`).not.toBeNull();
    }
  });

  it("returns null for unknown scam types or stages", () => {
    expect(getTracker("none", "x")).toBeNull();
    expect(getTracker("other", "x")).toBeNull();
    expect(getTracker("pig_butchering", null)).toBeNull();
    expect(getTracker("pig_butchering", "something_unknown")).toBeNull();
    expect(getTracker(null, "x")).toBeNull();
  });

  it("exposes all stage ids", () => {
    expect(ALL_STAGE_IDS.length).toBe(
      Object.values(SCRIPTS).reduce((n, s) => n + s.stages.length, 0),
    );
  });
});
