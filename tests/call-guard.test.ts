import { describe, expect, it } from "vitest";
import {
  buildGuardSummary,
  CALL_GUARD_REASONS,
  callGuardEvidence,
  GUARD_LABEL_KEYS,
  GUARD_WHY_KEYS,
  toggleGuardReason,
} from "../src/lib/call-guard.ts";
import { decide } from "../src/lib/verdict.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import { getDict, LANGS } from "../src/lib/i18n.ts";
import { ALARM_VIBRATION, alarmVibrate } from "../src/lib/vibrate.ts";
import type { ChatClient } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";

const none = { scam_type: "none" as const, stage: null, red_flags: [] };

describe("12d Call Guard: the five choices", () => {
  it("has the five reasons, each with a label and a one-line why, in every language", () => {
    expect([...CALL_GUARD_REASONS]).toEqual(["money", "code", "app", "secret", "details"]);
    for (const lang of LANGS) {
      const ui = getDict(lang).ui;
      for (const r of CALL_GUARD_REASONS) {
        expect(ui[GUARD_LABEL_KEYS[r]].length, `${lang}.${r}`).toBeGreaterThan(0);
        expect(ui[GUARD_WHY_KEYS[r]].length, `${lang}.${r}`).toBeGreaterThan(0);
      }
      expect(ui.guardHangUp.length).toBeGreaterThan(0);
      expect(ui.guardCallBack.length).toBeGreaterThan(0);
    }
    expect(getDict("en").ui.guardTitle).toBe("What are they asking for?");
    expect(getDict("en").ui.guardHangUp).toBe("Hang up now");
  });

  it("taps toggle on and off (any reason on means the red alarm shows)", () => {
    let sel = toggleGuardReason([], "money");
    expect(sel).toEqual(["money"]);
    sel = toggleGuardReason(sel, "code");
    expect(sel).toEqual(["money", "code"]);
    sel = toggleGuardReason(sel, "money");
    expect(sel).toEqual(["code"]);
  });
});

describe("12d Call Guard reasons → code-side evidence → red verdict", () => {
  it("each tapped reason becomes one evidence item, deduplicated, in fixed order", () => {
    const ev = callGuardEvidence(["secret", "money", "money"]);
    expect(ev.map((e) => e.check)).toEqual(["call_guard:money", "call_guard:secret"]);
    expect(ev.every((e) => e.status === "flag")).toBe(true);
    expect(callGuardEvidence([])).toEqual([]);
  });

  it("decide(): any Call Guard evidence → high risk with reason call_guard_red_flag", () => {
    const v = decide(none, callGuardEvidence(["code"]));
    expect(v.level).toBe("high_risk");
    expect(v.reasons[0].rule).toBe("call_guard_red_flag");
    expect(v.reasons[0].detail).toContain("code or password");
  });

  it("no taps → no Call Guard rule (an empty 'I hung up' isn't high risk by itself)", () => {
    expect(decide(none, []).level).toBe("no_signs");
  });
});

describe("12d [I hung up] → /api/check handoff", () => {
  const fetchFn: FetchLike = async () => new Response(JSON.stringify({ services: [] }), { status: 200 });
  const noneClient: ChatClient = async () => ({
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
  });

  it("the summary text names what was tapped and the failed question", () => {
    const s = buildGuardSummary("en", ["money", "secret"], true);
    expect(s).toContain("During a phone call I tapped what the caller was asking for (Call Guard).");
    expect(s).toContain("They asked for: Money · gift cards · crypto; Keep it secret · don't hang up.");
    expect(s).toContain("I asked something only the real person would know, and they couldn't answer.");
    expect(buildGuardSummary("zh", ["code"], false)).toContain("验证码或密码");
  });

  it("runCheck with call_guard → high risk, call_guard_red_flag first, caller-ID lines", async () => {
    resetRdapBootstrapCache();
    const out = await runCheck(
      { mode: "call", text: buildGuardSummary("en", ["app"], false), call_guard: ["app"] },
      { client: noneClient, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.verdict.level).toBe("high_risk");
    expect(out.body.verdict.reasons[0].rule).toBe("call_guard_red_flag");
    expect(out.body.evidence.some((e) => e.check === "call_guard:app")).toBe(true);
    expect(out.body.actions[0]).toBe(getDict("en").ui.callerIdFaked);
  });

  it("call_guard is ignored outside call modes, and unknown reasons are rejected", async () => {
    resetRdapBootstrapCache();
    const text = await runCheck(
      { text: "see you at six", call_guard: ["money"] },
      { client: noneClient, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(text.status === 200 && text.body.verdict.level).toBe("no_signs");
    const bad = await runCheck({ mode: "call", text: "x", call_guard: ["lottery"] });
    expect(bad.status).toBe(400);
  });
});

describe("12c: red alarms vibrate where supported (and never break where not)", () => {
  it("calls navigator.vibrate with a short pattern", () => {
    const calls: number[][] = [];
    expect(alarmVibrate({ vibrate: (p) => (calls.push(p), true) })).toBe(true);
    expect(calls).toEqual([ALARM_VIBRATION]);
  });
  it("does not call vibrate before the person has tapped the page (Chrome blocks it and logs an error)", () => {
    const calls: number[][] = [];
    const nav = { vibrate: (p: number[]) => (calls.push(p), true), userActivation: { hasBeenActive: false } };
    expect(alarmVibrate(nav)).toBe(false);
    expect(calls).toEqual([]);
    expect(alarmVibrate({ ...nav, userActivation: { hasBeenActive: true } })).toBe(true);
    expect(calls).toEqual([ALARM_VIBRATION]);
  });
  it("is a no-op without a vibration API (iPhone Safari) or when it throws", () => {
    expect(alarmVibrate({})).toBe(false);
    expect(alarmVibrate(undefined)).toBe(false);
    expect(
      alarmVibrate({
        vibrate: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe(false);
  });
});
