import { describe, expect, it } from "vitest";
import {
  checkReducer,
  errorKeyFor,
  INITIAL_CHECK_STATE,
  requestCheck,
  type CheckState,
} from "../src/lib/client-check.ts";
import type { CheckResponse } from "../src/lib/check-flow.ts";

const TEXT_RESULT = {
  verdict: { level: "high_risk", title: "High risk", explanation: "x", reasons: [], partial: false },
  verified_flags: [],
  dropped_quotes: 0,
  evidence: [],
  tracker: null,
  actions: [],
  lang: "en",
  models: { reading: "m" },
  cost_usd: null,
  timings: { reading_ms: 1, evidence_ms: 1, extra_domains_ms: 0, total_ms: 2 },
} as unknown as CheckResponse;

function fakeFetch(status: number, body: unknown) {
  return async () => new Response(JSON.stringify(body), { status });
}

describe("checkReducer", () => {
  it("clears the previous result as soon as a new check starts", () => {
    const withResult = checkReducer(INITIAL_CHECK_STATE, {
      type: "success",
      result: TEXT_RESULT,
      checkedText: "hi",
      source: "text",
    });
    const started = checkReducer(withResult, { type: "start" });
    expect(started.loading).toBe(true);
    expect(started.result).toBeNull();
    expect(started.checkedText).toBeNull();
    expect(started.source).toBeNull();
  });

  it("a text check followed by a failing screenshot check never shows the old result", async () => {
    let state: CheckState = INITIAL_CHECK_STATE;

    state = checkReducer(state, { type: "start" });
    state = checkReducer(
      state,
      await requestCheck({ text: "buy gift cards" }, "en", fakeFetch(200, TEXT_RESULT)),
    );
    expect(state.result).toEqual(TEXT_RESULT);
    expect(state.source).toBe("text");

    state = checkReducer(state, { type: "start" });
    expect(state.result).toBeNull();
    state = checkReducer(
      state,
      await requestCheck(
        { image: "data:image/png;base64,AAAA" },
        "en",
        fakeFetch(502, { error: "Vision model error (HTTP 403)" }),
      ),
    );
    expect(state.loading).toBe(false);
    expect(state.result).toBeNull();
    expect(state.checkedText).toBeNull();
    expect(state.error).toBe("errorVisionFailed");
  });

  it("a network failure on a screenshot also leaves no result", async () => {
    let state = checkReducer(INITIAL_CHECK_STATE, {
      type: "success",
      result: TEXT_RESULT,
      checkedText: "hi",
      source: "text",
    });
    state = checkReducer(state, { type: "start" });
    const failing = async () => {
      throw new Error("offline");
    };
    state = checkReducer(state, await requestCheck({ image: "x" }, "en", failing));
    expect(state.result).toBeNull();
    expect(state.error).toBe("errorVisionFailed");
  });

  it("client-side validation keeps the current result and only sets the error", () => {
    const withResult = checkReducer(INITIAL_CHECK_STATE, {
      type: "success",
      result: TEXT_RESULT,
      checkedText: "hi",
      source: "text",
    });
    const invalid = checkReducer(withResult, { type: "invalid", error: "errorEmpty" });
    expect(invalid.result).toBe(TEXT_RESULT);
    expect(invalid.error).toBe("errorEmpty");
  });
});

describe("requestCheck", () => {
  it("labels a screenshot result with its source and uses the transcribed text", async () => {
    const out = await requestCheck(
      { image: "data:image/png;base64,AAAA" },
      "en",
      fakeFetch(200, { ...TEXT_RESULT, transcribed_text: "read from image" }),
    );
    expect(out.type).toBe("success");
    if (out.type === "success") {
      expect(out.source).toBe("screenshot");
      expect(out.checkedText).toBe("read from image");
    }
  });

  it("labels a text result with its source", async () => {
    const out = await requestCheck({ text: "hello" }, "en", fakeFetch(200, TEXT_RESULT));
    expect(out.type === "success" && out.source).toBe("text");
  });
});

describe("errorKeyFor", () => {
  it("maps statuses to plain errors per input type", () => {
    expect(errorKeyFor(413, "screenshot")).toBe("errorImageTooBig");
    expect(errorKeyFor(400, "screenshot")).toBe("errorImageType");
    expect(errorKeyFor(502, "screenshot")).toBe("errorVisionFailed");
    expect(errorKeyFor(503, "screenshot")).toBe("errorScreenshotsPaused");
    expect(errorKeyFor(429, "screenshot")).toBe("errorRateLimited");
    expect(errorKeyFor(429, "text")).toBe("errorRateLimited");
    expect(errorKeyFor(400, "text")).toBe("errorTooLong");
    expect(errorKeyFor(500, "text")).toBe("errorGeneric");
  });
});

describe("requestCheck: email", () => {
  it("labels an email result and sends mode + link", async () => {
    let sent = "";
    const fetchFn = async (_url: string, init: RequestInit) => {
      sent = String(init.body);
      return new Response(JSON.stringify(TEXT_RESULT), { status: 200 });
    };
    const out = await requestCheck(
      { text: "From: a@b.example\n\nhi", mode: "email", link: "https://x.example" },
      "en",
      fetchFn,
    );
    expect(out.type === "success" && out.source).toBe("email");
    expect(JSON.parse(sent)).toMatchObject({ mode: "email", link: "https://x.example", lang: "en" });
  });
});

describe("requestCheck: phone call", () => {
  it("labels a call result and shows the combined recap text", async () => {
    const fetchFn = fakeFetch(200, { ...TEXT_RESULT, assembled_text: "My own account of a phone call…" });
    const out = await requestCheck({ mode: "call", call: { who: "IRS" } }, "en", fetchFn);
    expect(out.type).toBe("success");
    if (out.type === "success") {
      expect(out.source).toBe("call");
      expect(out.checkedText).toBe("My own account of a phone call…");
    }
  });
});

describe("requestCheck: listen mode", () => {
  it("labels a live call transcript result", async () => {
    const fetchFn = fakeFetch(200, { ...TEXT_RESULT, assembled_text: "Live transcript of a phone call…" });
    const out = await requestCheck({ mode: "call_transcript", transcript: "hello" }, "en", fetchFn);
    expect(out.type === "success" && out.source).toBe("live_call");
    expect(out.type === "success" && out.checkedText).toBe("Live transcript of a phone call…");
  });
});
