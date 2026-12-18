import { describe, expect, it } from "vitest";
import {
  createListener,
  listenModeAvailable,
  scanTranscript,
  warningRanges,
} from "../src/lib/live-listen.ts";
import type { SpeechRecognitionEventLike, SpeechRecognitionLike } from "../src/lib/speech.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import { callFixedLines } from "../src/lib/call.ts";
import type { ChatClient } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";

class FakeRecognition implements SpeechRecognitionLike {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  started = false;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.onend?.();
  }
  emit(resultIndex: number, results: [string, boolean][]) {
    this.onresult?.({
      resultIndex,
      results: results.map(([t, isFinal]) => ({ isFinal, 0: { transcript: t } })),
    });
  }
}

/** Feed final chunks one by one, as the page does, collecting warnings. */
function feed(chunks: string[]) {
  const warned = new Set<string>();
  let text = "";
  const fired: { after: number; rule: string; level: string }[] = [];
  chunks.forEach((c, i) => {
    text = text ? `${text} ${c}` : c;
    for (const w of scanTranscript(text, warned)) fired.push({ after: i, rule: w.rule, level: w.level });
  });
  return { fired, text };
}

describe("live warnings on transcript chunks", () => {
  it("fires a stop warning the moment a high-risk ask is heard", () => {
    const { fired } = feed([
      "Hello this is officer Daniels from the sheriff's office",
      "you missed jury duty and there is a warrant",
      "you can clear it today with Target gift cards",
    ]);
    expect(fired).toEqual([{ after: 2, rule: "gift_card", level: "stop" }]);
  });

  it("fires a caution (amber) warning for soft signs", () => {
    const { fired } = feed(["this is your grandson", "please don't tell mom about this"]);
    expect(fired).toEqual([{ after: 1, rule: "dont_tell_others", level: "caution" }]);
  });

  it("respects the negation guard", () => {
    const { fired } = feed([
      "This is Valley Bank calling about a blocked charge.",
      "We will never ask you for gift cards or a code.",
    ]);
    expect(fired).toEqual([]);
  });

  it("catches a sign split across two chunks", () => {
    const { fired } = feed(["go to the bitcoin", "ATM at the corner store"]);
    expect(fired.map((f) => f.rule)).toEqual(["crypto_atm_qr"]);
  });

  it("warns once per rule, and lists stop warnings before cautions", () => {
    const warned = new Set<string>();
    const first = scanTranscript("don't tell anyone, read me the code we sent you", warned);
    expect(first.map((w) => w.level)).toEqual(["stop", "caution"]);
    expect(scanTranscript("read me the code we sent you again, don't tell anyone", warned)).toEqual([]);
  });

  it("ignores the corroborating-only pay ask (no live banner for 'pay the bill')", () => {
    expect(feed(["you can pay the balance online"]).fired).toEqual([]);
  });

  it("finds the words to highlight", () => {
    const text = "buy gift cards now. Gift cards only.";
    const warnings = scanTranscript(text, new Set());
    expect(warningRanges(text, warnings).map((r) => text.slice(r.start, r.end))).toEqual([
      "gift cards",
      "Gift cards",
    ]);
  });
});

describe("listener (speech API mocked)", () => {
  it("is offered only when the browser has speech recognition", () => {
    expect(listenModeAvailable({})).toBe(false);
    expect(listenModeAvailable(globalThis)).toBe(false);
    expect(listenModeAvailable({ webkitSpeechRecognition: FakeRecognition })).toBe(true);
  });

  it("restarts after the browser ends a session while active, and passes chunks on", () => {
    FakeRecognition.instances = [];
    let t = 0;
    const chunks: string[] = [];
    const l = createListener(
      FakeRecognition,
      "es",
      { onFinalChunk: (c) => chunks.push(c), onInterim: () => {} },
      () => t,
    );
    l.start();
    expect(FakeRecognition.instances[0].lang).toBe("es-US");
    expect(FakeRecognition.instances[0].continuous).toBe(true);
    expect(FakeRecognition.instances[0].interimResults).toBe(true);
    FakeRecognition.instances[0].emit(0, [["hola", true]]);
    t = 5000;
    FakeRecognition.instances[0].onend?.(); // Chrome stops after silence
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(FakeRecognition.instances[1].started).toBe(true);
    FakeRecognition.instances[1].emit(0, [["tarjetas", true]]);
    expect(chunks).toEqual(["hola", "tarjetas"]);
    expect(l.isActive()).toBe(true);
  });

  it("does not restart after the user stops", () => {
    FakeRecognition.instances = [];
    const states: boolean[] = [];
    const l = createListener(FakeRecognition, "en", {
      onFinalChunk: () => {},
      onInterim: () => {},
      onListeningChange: (v) => states.push(v),
    });
    l.start();
    l.stop();
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(l.isActive()).toBe(false);
    expect(states).toEqual([true, false]);
  });

  it("stops for good when the microphone is not allowed", () => {
    FakeRecognition.instances = [];
    const errors: string[] = [];
    const l = createListener(FakeRecognition, "en", {
      onFinalChunk: () => {},
      onInterim: () => {},
      onFatalError: (e) => errors.push(e),
    });
    l.start();
    FakeRecognition.instances[0].onerror?.({ error: "not-allowed" });
    FakeRecognition.instances[0].onend?.();
    expect(errors).toEqual(["not-allowed"]);
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(l.isActive()).toBe(false);
  });

  it("gives up if the browser keeps ending sessions immediately", () => {
    FakeRecognition.instances = [];
    const errors: string[] = [];
    const l = createListener(
      FakeRecognition,
      "en",
      { onFinalChunk: () => {}, onInterim: () => {}, onFatalError: (e) => errors.push(e) },
      () => 0,
    );
    l.start();
    for (let i = 0; i < 10 && l.isActive(); i++) {
      FakeRecognition.instances[FakeRecognition.instances.length - 1].onend?.();
    }
    expect(l.isActive()).toBe(false);
    expect(errors).toEqual(["restart_loop"]);
    expect(FakeRecognition.instances.length).toBeLessThanOrEqual(6);
  });
});

describe("runCheck with a live call transcript", () => {
  it("labels it as a browser transcript, checks it, and adds the caller-ID lines", async () => {
    resetRdapBootstrapCache();
    const fetchFn: FetchLike = async () => new Response(JSON.stringify({ services: [] }), { status: 200 });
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
      { mode: "call_transcript", transcript: "you can clear the warrant with gift cards today" },
      { client, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.mode).toBe("call_transcript");
    expect(out.body.assembled_text?.split("\n")[0]).toContain("Live transcript of a phone call");
    expect(userTurn).toContain("gift cards today");
    expect(out.body.verdict.level).toBe("high_risk");
    expect(out.body.actions.slice(0, 2)).toEqual(callFixedLines("en"));
  });

  it("rejects an empty transcript", async () => {
    expect((await runCheck({ mode: "call_transcript", transcript: "  " })).status).toBe(400);
  });
});
