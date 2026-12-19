import { describe, expect, it } from "vitest";
import {
  assembleCallRecap,
  CALL_FIELDS,
  callFixedLines,
  hasAnyCallAnswer,
} from "../src/lib/call.ts";
import { detectPatterns } from "../src/lib/evidence/patterns.ts";
import { LANGS } from "../src/lib/i18n.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import type { ChatClient } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";

describe("assembleCallRecap", () => {
  it("labels the text as the person's own account and keeps answers word for word", () => {
    const text = assembleCallRecap(
      { who: "Valley Bank fraud team", how: "read them the code sent to my phone" },
      "en",
    );
    expect(text.split("\n")[0]).toBe(
      "My own account of a phone call, written from memory (not a recording).",
    );
    expect(text).toContain("Who they said they were: Valley Bank fraud team");
    expect(text).toContain("How they wanted money or information: read them the code sent to my phone");
  });

  it("leaves out empty and whitespace-only answers, in field order", () => {
    const text = assembleCallRecap({ other: "  said I'd be arrested ", who: "", number: "(555) 555-0101" }, "en");
    const lines = text.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe("Number shown on my phone: (555) 555-0101");
    expect(lines[2]).toBe("Other things they said: said I'd be arrested");
  });

  it("uses the page language for its labels", () => {
    expect(assembleCallRecap({ who: "IRS" }, "zh")).toContain("对方自称: IRS");
    expect(assembleCallRecap({ who: "IRS" }, "es")).toContain("Quién dijeron que eran: IRS");
  });

  it("its own labels never trigger a pattern check, in any language", () => {
    const all = Object.fromEntries(CALL_FIELDS.map((f) => [f, "x"]));
    for (const lang of LANGS) {
      expect(detectPatterns(assembleCallRecap(all, lang)), lang).toEqual([]);
    }
  });
});

describe("hasAnyCallAnswer", () => {
  it("needs at least one non-empty answer", () => {
    expect(hasAnyCallAnswer({})).toBe(false);
    expect(hasAnyCallAnswer({ who: "  ", want: "" })).toBe(false);
    expect(hasAnyCallAnswer({ number: "555" })).toBe(true);
  });
});

describe("callFixedLines", () => {
  it("has the caller-ID and hang-up lines in every language", () => {
    expect(callFixedLines("en")).toEqual([
      "Caller ID can be faked. A real bank or government number on your screen proves nothing.",
      "Hang up and call the number on the back of your card or on the agency's official website.",
    ]);
    for (const lang of LANGS) expect(callFixedLines(lang)).toHaveLength(2);
  });

  it("never suggests recording the call", () => {
    for (const lang of LANGS) {
      for (const line of callFixedLines(lang)) expect(/record/i.test(line)).toBe(false);
    }
  });
});

describe("runCheck in call mode", () => {
  const fetchFn: FetchLike = async (url: string) =>
    url === "https://data.iana.org/rdap/dns.json"
      ? new Response(JSON.stringify({ services: [] }), { status: 200 })
      : new Response("{}", { status: 404 });

  it("checks the combined recap, verifies quotes against it, and adds the fixed lines first", async () => {
    resetRdapBootstrapCache();
    let userTurn = "";
    const client: ChatClient = async (body) => {
      userTurn = String(body.messages[1].content);
      return {
        ok: true,
        content: JSON.stringify({
          scam_type: "bank_impersonation",
          stage: "code",
          red_flags: [
            { quote: "read them the code sent to my phone", why: "Code request" },
            { quote: "this was never said", why: "Invented" },
          ],
          money_requested: null,
          payment_method: "none",
          urls: [],
          phones: [],
        }),
      };
    };
    const out = await runCheck(
      {
        mode: "call",
        call: { who: "Valley Bank fraud team", how: "read them the code sent to my phone" },
      },
      { client, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.mode).toBe("call");
    expect(out.body.assembled_text).toContain("My own account of a phone call");
    expect(userTurn).toContain("Who they said they were: Valley Bank fraud team");
    expect(out.body.verified_flags.map((f) => f.quote)).toEqual(["read them the code sent to my phone"]);
    expect(out.body.dropped_quotes).toBe(1);
    expect(out.body.actions.slice(0, 2)).toEqual(callFixedLines("en"));
    // "read them the code" is a code request: high risk from a code-checked rule.
    expect(out.body.verdict.level).toBe("high_risk");
  });

  it("adds the fixed lines even when no scam signs are found", async () => {
    resetRdapBootstrapCache();
    const client: ChatClient = async () => ({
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
    const out = await runCheck(
      { mode: "call", call: { who: "my pharmacy", want: "said my prescription is ready" } },
      { client, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.verdict.level).toBe("no_signs");
    expect(out.body.actions.slice(0, 2)).toEqual(callFixedLines("en"));
    expect(out.body.actions).toContain("No scam signs found. If unsure, call the company on a number you trust.");
  });

  it("rejects a call with every box empty", async () => {
    const out = await runCheck({ mode: "call", call: { who: " ", other: "" } });
    expect(out.status).toBe(400);
  });

  it("text mode never adds the call lines", async () => {
    resetRdapBootstrapCache();
    const client: ChatClient = async () => ({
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
    const out = await runCheck({ text: "see you at 6" }, { client, fetch: fetchFn, dfpiSnapshot: [] });
    expect(out.status === 200 && out.body.actions).toEqual(["No scam signs found. If unsure, call the company on a number you trust."]);
  });
});
