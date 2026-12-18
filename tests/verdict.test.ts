import { describe, expect, it } from "vitest";
import { decide } from "../src/lib/verdict.ts";
import type { EvidenceResult } from "../src/lib/evidence/types.ts";

function ev(check: string, status: EvidenceResult["status"] = "flag"): EvidenceResult {
  return { check, status, detail: `detail for ${check}`, source: "test", ms: 0 };
}

function reading(over: Partial<{ scam_type: string; stage: string | null; red_flags: { quote: string; why: string }[] }> = {}) {
  return {
    scam_type: "none",
    stage: null,
    red_flags: [],
    ...over,
  } as Parameters<typeof decide>[0];
}

const flag = (q: string) => ({ quote: q, why: "why" });

describe("decide: reported", () => {
  it("is reported when a DFPI snapshot entry matches", () => {
    const v = decide(reading(), [ev("dfpi_tracker:VaultPath Trades")]);
    expect(v.level).toBe("reported");
    expect(v.reasons.map((r) => r.rule)).toContain("dfpi_match");
  });

  it("reported beats high risk", () => {
    const v = decide(reading({ scam_type: "pig_butchering" }), [
      ev("dfpi_tracker:VaultPath Trades"),
      ev("pattern:gift_card"),
    ]);
    expect(v.level).toBe("reported");
    expect(v.reasons.map((r) => r.rule)).toContain("pattern:gift_card");
  });
});

describe("decide: high_risk", () => {
  it.each([
    "gift_card",
    "crypto_atm_qr",
    "wire_transfer",
    "withdrawal_fee",
    "safe_account",
    "remote_access_app",
    "code_request",
  ])("is high_risk on a %s pattern hit alone", (rule) => {
    const v = decide(reading(), [ev(`pattern:${rule}`)]);
    expect(v.level).toBe("high_risk");
    expect(v.reasons.map((r) => r.rule)).toEqual([`pattern:${rule}`]);
  });

  it("is high_risk when 2+ verified red flags come with a code-checked ask to pay", () => {
    const v = decide(
      reading({ scam_type: "fake_toll_delivery", red_flags: [flag("a b c d"), flag("e f g h")] }),
      [{ ...ev("pattern:pay_or_login_ask", "flag"), matched: "Pay the $6.85" }],
    );
    expect(v.level).toBe("high_risk");
    expect(v.reasons.map((r) => r.rule)).toContain("flags_with_ask");
    expect(v.reasons[0].detail).toContain("Pay the $6.85");
  });

  it("is only careful with 2+ verified red flags and no code-checked signal", () => {
    // Principle: model-judged flags can raise concern, not high risk.
    const v = decide(
      reading({ scam_type: "bank_impersonation", red_flags: [flag("a b c d"), flag("e f g h")] }),
      [],
    );
    expect(v.level).toBe("careful");
    expect(v.reasons.map((r) => r.rule)).toEqual(["two_or_more_red_flags"]);
  });

  it("a pay/login ask alone never raises the verdict", () => {
    const none = decide(reading({}), [ev("pattern:pay_or_login_ask", "flag")]);
    expect(none.level).toBe("no_signs");
    const oneFlag = decide(
      reading({ scam_type: "other", red_flags: [flag("a b c d")] }),
      [ev("pattern:pay_or_login_ask", "flag")],
    );
    expect(oneFlag.level).toBe("careful");
    expect(oneFlag.reasons.map((r) => r.rule)).toEqual(["model_claim_only"]);
  });

  it("is high_risk when a new domain (under 90 days) pairs with scam_type != none", () => {
    const v = decide(reading({ scam_type: "pig_butchering", red_flags: [flag("only one")] }), [
      ev("domain_age:new.example", "flag"),
    ]);
    expect(v.level).toBe("high_risk");
    expect(v.reasons.map((r) => r.rule)).toContain("new_domain_with_scam_type");
  });
});

describe("decide: careful", () => {
  it("is careful when scam_type != none with 0 verified flags (model claim alone)", () => {
    const v = decide(reading({ scam_type: "pig_butchering", stage: "friendship" }), []);
    expect(v.level).toBe("careful");
    expect(v.reasons.map((r) => r.rule)).toEqual(["model_claim_only"]);
  });

  it("is careful when scam_type != none with 1 verified flag", () => {
    const v = decide(
      reading({ scam_type: "pig_butchering", red_flags: [flag("just one flag")] }),
      [],
    );
    expect(v.level).toBe("careful");
    expect(v.reasons.map((r) => r.rule)).toContain("model_claim_only");
  });

  it.each(["dont_tell_others", "tight_deadline"])(
    "is careful on a %s hit alone",
    (rule) => {
      const v = decide(reading(), [ev(`pattern:${rule}`)]);
      expect(v.level).toBe("careful");
      expect(v.reasons.map((r) => r.rule)).toEqual([`pattern:${rule}`]);
    },
  );

  it("is careful when a new domain appears alone", () => {
    const v = decide(reading(), [ev("domain_age:new.example", "flag")]);
    expect(v.level).toBe("careful");
    expect(v.reasons.map((r) => r.rule)).toEqual(["new_domain_only"]);
  });

  it("is careful on a pig-butchering wrong-number opener", () => {
    const v = decide(
      reading({ scam_type: "pig_butchering", stage: "wrong_number_opener" }),
      [],
    );
    expect(v.level).toBe("careful");
    expect(v.reasons.map((r) => r.rule)).toContain("wrong_number_opener");
  });
});

describe("decide: no_signs", () => {
  it("is no_signs when nothing fires", () => {
    const v = decide(reading(), [ev("domain_age:old.example", "ok"), ev("domain_age:gone.example", "unknown")]);
    expect(v.level).toBe("no_signs");
    expect(v.reasons.map((r) => r.rule)).toEqual(["no_signs"]);
  });

  it("does not treat unknown domain checks as flags", () => {
    const v = decide(reading(), [ev("domain_age:gone.example", "unknown")]);
    expect(v.level).toBe("no_signs");
  });

  it("does not treat an old domain + scam_type none as anything but no_signs", () => {
    const v = decide(reading(), [ev("domain_age:old.example", "ok")]);
    expect(v.level).toBe("no_signs");
  });
});

describe("decide: partial", () => {
  it("still decides from patterns + domains when the model call failed", () => {
    const v = decide(reading(), [ev("pattern:gift_card")], { partial: true });
    expect(v.level).toBe("high_risk");
    expect(v.partial).toBe(true);
  });

  it("marks partial true on no_signs when model failed", () => {
    const v = decide(reading(), [], { partial: true });
    expect(v.level).toBe("no_signs");
    expect(v.partial).toBe(true);
  });

  it("defaults partial to false", () => {
    expect(decide(reading(), []).partial).toBe(false);
  });
});
