import { describe, expect, it } from "vitest";
import { looksLikeEmail } from "../src/lib/email.ts";
import {
  INITIAL_KIND,
  kindOnExample,
  kindOnManualPick,
  kindOnTextChange,
} from "../src/lib/compose-kind.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import { requestCheck } from "../src/lib/client-check.ts";
import { callFixedLines } from "../src/lib/call.ts";
import type { ChatClient } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";
import type { CheckResponse } from "../src/lib/check-flow.ts";

describe("11a: email auto-detection", () => {
  it("detects a From: or Reply-To: line among the first 25 lines", () => {
    expect(looksLikeEmail("From: Valley Bank <alerts@valleybank.example>\n\nYour account is on hold.")).toBe(true);
    expect(looksLikeEmail("Reply-To: help@desk.example\n\nHello")).toBe(true);
    expect(looksLikeEmail("Reply to: help@desk.example\n\nHello")).toBe(true);
    // a From: line on line 25 still counts, line 26 does not
    const padded = (n: number) => Array.from({ length: n }, (_, i) => `line ${i}`).join("\n");
    expect(looksLikeEmail(padded(24) + "\nFrom: a@b.example")).toBe(true);
    expect(looksLikeEmail(padded(25) + "\nFrom: a@b.example")).toBe(false);
  });

  it("detects a 'Name <address>' line", () => {
    expect(looksLikeEmail("Valley Bank Security <alerts@valleybank.example>\n\nDear customer")).toBe(true);
    expect(looksLikeEmail('"Help Desk" <help@desk.example>\n\nHi')).toBe(true);
  });

  it("does not treat ordinary texts as email", () => {
    expect(looksLikeEmail("Hi, is this Linda? Sorry, wrong number 😊")).toBe(false);
    expect(looksLikeEmail("Your account shows $86,400. Pay the 10% withdrawal tax.")).toBe(false);
    expect(looksLikeEmail("From now on send it to my other number")).toBe(false);
    expect(looksLikeEmail("Write me at someone@mail.example")).toBe(false);
    expect(looksLikeEmail("I <3 you")).toBe(false);
    expect(looksLikeEmail("")).toBe(false);
  });

  it("ignores a From: line quoted deep in a thread (lower down)", () => {
    const quoted = [
      "Hi, did you get my invoice?",
      "Thanks",
      ...Array.from({ length: 28 }, () => "> ..."),
      "> From: Someone <someone@example.com>",
    ].join("\n");
    expect(looksLikeEmail(quoted)).toBe(false);
  });
});

describe("11a: kind state — auto-detect and manual override", () => {
  it("defaults to text and switches to email when the paste has headers", () => {
    expect(INITIAL_KIND).toEqual({ kind: "text", pinned: false });
    const s1 = kindOnTextChange(INITIAL_KIND, "From: a@b.example\n\nHi");
    expect(s1).toEqual({ kind: "email", pinned: false });
    // Editing the email keeps email; plain text goes back to text.
    expect(kindOnTextChange(s1, "From: a@b.example\n\nHi there").kind).toBe("email");
    expect(kindOnTextChange(s1, "hello there").kind).toBe("text");
  });

  it("a manual pick sticks while typing, and clearing the box resets it", () => {
    const call = kindOnManualPick("call");
    expect(call).toEqual({ kind: "call", pinned: true });
    // Typing email headers does not override a pinned "Phone call I had".
    expect(kindOnTextChange(call, "From: a@b.example\n\nHello")).toEqual({ kind: "call", pinned: true });
    const text = kindOnManualPick("text");
    expect(kindOnTextChange(text, "From: a@b.example\n\nHello").kind).toBe("text");
    // Clearing the box back to automatic.
    expect(kindOnTextChange(call, "   ")).toEqual(INITIAL_KIND);
    expect(kindOnTextChange(text, "")).toEqual(INITIAL_KIND);
  });

  it("the example link resets to automatic text", () => {
    expect(kindOnExample()).toEqual(INITIAL_KIND);
  });
});

describe("11a: 'Phone call I had' sends one free-text account", () => {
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

  it("the server adds the 'my own account of a call' header and the caller-ID lines", async () => {
    resetRdapBootstrapCache();
    let userTurn = "";
    const client: ChatClient = async (body) => {
      userTurn = String(body.messages[1].content);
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
    const out = await runCheck(
      { mode: "call", text: "Someone said they were from the bank and asked for my code." },
      { client, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.mode).toBe("call");
    expect(out.body.assembled_text).toContain("My own account of a phone call, written from memory (not a recording).");
    expect(out.body.assembled_text).toContain("Someone said they were from the bank and asked for my code.");
    expect(userTurn).toContain("My own account of a phone call");
    expect(out.body.actions.slice(0, 2)).toEqual(callFixedLines("en"));
  });

  it("only_us_failed works with the free-text call too", async () => {
    resetRdapBootstrapCache();
    const out = await runCheck(
      { mode: "call", text: "I asked what we ate last time and they hung up.", only_us_failed: true },
      { client: noneClient, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status === 200 && out.body.verdict.level).toBe("high_risk");
    expect(out.status === 200 && out.body.verdict.reasons[0].rule).toBe("failed_only_us_check");
  });

  it("the client labels a free-text call as source 'call' and shows the assembled text", async () => {
    const result = {
      verdict: { level: "careful", title: "Be careful", explanation: "x", reasons: [], partial: false },
      verified_flags: [],
      dropped_quotes: 0,
      claimed_identity: "none",
      identity_quote: null,
      evidence: [],
      tracker: null,
      actions: [],
      lang: "en",
      mode: "call",
      assembled_text: "My own account of a phone call…\nHello",
      models: { reading: "m" },
      cost_usd: null,
      timings: { reading_ms: 1, evidence_ms: 1, extra_domains_ms: 0, total_ms: 2 },
    } as unknown as CheckResponse;
    const fetchMock = async () => new Response(JSON.stringify(result), { status: 200 });
    const out = await requestCheck({ text: "Hello", mode: "call" }, "en", fetchMock);
    expect(out.type).toBe("success");
    if (out.type === "success") {
      expect(out.source).toBe("call");
      expect(out.checkedText).toContain("My own account of a phone call");
    }
  });
});
