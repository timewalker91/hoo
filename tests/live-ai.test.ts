import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildModelNote,
  canSendLiveAi,
  extractModelFindings,
  isFreshResponse,
  LIVE_AI_MAX_CHARS,
  LIVE_AI_MIN_INTERVAL_MS,
  LIVE_AI_MIN_NEW_CHARS,
  modelQuoteRanges,
  tailForLiveAi,
  type ListenAiResponse,
} from "../src/lib/live-ai.ts";
import { scanTranscript } from "../src/lib/live-listen.ts";
import { readLiveTranscript } from "../src/lib/listen-read.ts";
import type { ChatClient, ChatRequestBody } from "../src/lib/read.ts";
import { createDailyCounter, createListenLimiter, createRateLimiter } from "../src/lib/rate-limit.ts";

const gate = (over: Partial<Parameters<typeof canSendLiveAi>[0]> = {}) => ({
  now: 100_000,
  lastSentAt: 0,
  finalLength: 200,
  lastSentLength: 0,
  inFlight: false,
  listening: true,
  ...over,
});

describe("live AI timing gate", () => {
  it("sends only after 15 s AND 80 new characters, with nothing in flight", () => {
    expect(LIVE_AI_MIN_INTERVAL_MS).toBe(15_000);
    expect(LIVE_AI_MIN_NEW_CHARS).toBe(80);
    expect(canSendLiveAi(gate())).toBe(true);
    expect(canSendLiveAi(gate({ now: 14_999, lastSentAt: 0 }))).toBe(false);
    expect(canSendLiveAi(gate({ finalLength: 79 }))).toBe(false);
    expect(canSendLiveAi(gate({ finalLength: 80 }))).toBe(true);
  });

  it("counts new characters since the last send, not total length", () => {
    expect(canSendLiveAi(gate({ lastSentAt: 80_000, lastSentLength: 150, finalLength: 229 }))).toBe(false);
    expect(canSendLiveAi(gate({ lastSentAt: 80_000, lastSentLength: 150, finalLength: 230 }))).toBe(true);
    // 15 s since the last send, too
    expect(canSendLiveAi(gate({ lastSentAt: 90_000, lastSentLength: 0, finalLength: 500 }))).toBe(false);
  });

  it("never sends while a request is in flight, after listening stops, or before it starts", () => {
    expect(canSendLiveAi(gate({ inFlight: true }))).toBe(false);
    expect(canSendLiveAi(gate({ listening: false }))).toBe(false);
  });

  it("sends only the last ~4000 characters", () => {
    const long = "a".repeat(3000) + "b".repeat(5000);
    const tail = tailForLiveAi(long);
    expect(tail).toHaveLength(LIVE_AI_MAX_CHARS);
    expect(tail.endsWith("bbbb")).toBe(true);
    expect(tailForLiveAi("short")).toBe("short");
  });
});

describe("stale responses are dropped", () => {
  it("accepts only the newest request while still listening", () => {
    expect(isFreshResponse({ seq: 3, latestSeq: 3, listening: true })).toBe(true);
    // a newer request was sent meanwhile
    expect(isFreshResponse({ seq: 2, latestSeq: 3, listening: true })).toBe(false);
    // listening stopped (Stop and check, Back, error, unmount)
    expect(isFreshResponse({ seq: 3, latestSeq: 3, listening: false })).toBe(false);
  });
});

describe("model findings are amber notes only", () => {
  const TRANSCRIPT =
    "Grandma it's me I'm in trouble. I'm at the police station, please don't call Mom. I need 500 dollars for bail.";
  const RESPONSE: ListenAiResponse = {
    scam_type: "other",
    stage: "grandparent_scam",
    flags: [
      { quote: "I'm at the police station", why: "Claims to be in police custody" },
      { quote: "please don't call Mom", why: "Asks to keep it secret" },
      { quote: "this quote was never said", why: "Made up" },
    ],
    model: "deepseek-v4p1-flash-1214-ultrafast",
    reading_ms: 900,
    total_ms: 940,
  };

  it("builds the amber note text from the verified quotes that are still in the transcript", () => {
    const f = extractModelFindings(RESPONSE, TRANSCRIPT, "en")!;
    expect(f).not.toBeNull();
    expect(f.name).toBe("grandparent scam");
    expect(f.quotes.map((q) => q.quote)).toEqual(["I'm at the police station", "please don't call Mom"]);
    expect(buildModelNote(f, "en")).toBe(
      "Possible grandparent scam: \u201cI'm at the police station\u201d \u201cplease don't call Mom\u201d",
    );
  });

  it("uses the localized script name for known scam types", () => {
    const f = extractModelFindings({ ...RESPONSE, scam_type: "gift_card", stage: null }, TRANSCRIPT, "en")!;
    expect(f.name).toBe("Gift-card request");
    const zh = extractModelFindings({ ...RESPONSE, scam_type: "gift_card", stage: null }, TRANSCRIPT, "zh")!;
    expect(buildModelNote(zh, "zh")).toContain("礼品卡");
  });

  it("returns nothing when the model saw no scam and quoted nothing", () => {
    expect(extractModelFindings({ ...RESPONSE, scam_type: "none", flags: [] }, TRANSCRIPT, "en")).toBeNull();
    expect(extractModelFindings(null, TRANSCRIPT, "en")).toBeNull();
  });

  it("drops quotes that are no longer in the transcript", () => {
    const f = extractModelFindings(RESPONSE, "hello there, how are you", "en")!;
    expect(f.quotes).toEqual([]);
    expect(buildModelNote(f, "en")).toBe("Possible grandparent scam (the AI's reading of the call)");
  });

  it("never produces a stop banner: red banners come only from the code patterns", () => {
    // The model says "gift_card" and quotes a gift-card phrase, but the code
    // patterns find nothing in this transcript, so there is no stop warning.
    const text = "hello how are you today my friend";
    const findings = extractModelFindings(
      { ...RESPONSE, scam_type: "gift_card", flags: [{ quote: "my friend", why: "x" }] },
      text,
      "en",
    );
    expect(findings).not.toBeNull();
    expect(buildModelNote(findings!, "en").startsWith("Possible ")).toBe(true);
    const warned = new Set<string>();
    const codeWarnings = scanTranscript(text, warned);
    expect(codeWarnings.filter((w) => w.level === "stop")).toEqual([]);
    // ModelFindings carries no level at all; only the amber render path uses it.
    expect(Object.keys(findings!)).not.toContain("level");
  });

  it("highlights the model's quotes in the transcript", () => {
    const f = extractModelFindings(RESPONSE, TRANSCRIPT, "en");
    const ranges = modelQuoteRanges(TRANSCRIPT, f);
    expect(ranges.map((r) => TRANSCRIPT.slice(r.start, r.end))).toEqual([
      "I'm at the police station",
      "please don't call Mom",
    ]);
  });
});

describe("readLiveTranscript (fake model client)", () => {
  it("uses the call_transcript label, keeps only real quotes, reports the model", async () => {
    let body: ChatRequestBody | null = null;
    const client: ChatClient = async (b) => {
      body = b;
      return {
        ok: true,
        content: JSON.stringify({
          scam_type: "bank_impersonation",
          stage: "code",
          red_flags: [
            { quote: "read me the code", why: "Code request" },
            { quote: "not in the transcript", why: "Invented" },
          ],
          money_requested: null,
          payment_method: "none",
          urls: [],
          phones: [],
        }),
        model: "deepseek-v4p1-flash-1214-ultrafast",
      };
    };
    const out = await readLiveTranscript("Please read me the code we just sent", "en", { client });
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.flags).toEqual([{ quote: "read me the code", why: "Code request" }]);
    expect(out.body.model).toBe("deepseek-v4p1-flash-1214-ultrafast");
    expect(out.body.total_ms).toBeGreaterThanOrEqual(0);
    const user = String(body!.messages[1].content);
    expect(user).toContain("Live transcript of a phone call");
    expect(user).toContain("Please read me the code we just sent");
    expect(body!.temperature).toBe(0);
  });
});

describe("/api/listen limits", () => {
  it("allows 1 per 10 s per IP, 60 per hour, and shares the daily cap", () => {
    let t = 0;
    const daily = createDailyCounter();
    const listen = createListenLimiter({ per10s: 1, perHour: 60, dailyCap: 500 }, () => t, { daily });
    expect(listen.take("ip")).toEqual({ ok: true });
    const tooSoon = listen.take("ip");
    expect(tooSoon.ok).toBe(false);
    if (!tooSoon.ok) expect(tooSoon.reason).toBe("per_ip");

    // One request every 10 s: after 60 requests the hour window is full.
    let allowed = 1;
    for (let i = 1; i <= 60; i++) {
      t = i * 10_000;
      if (listen.take("ip").ok) allowed++;
    }
    expect(allowed).toBe(60);
    t = 60 * 10_000 + 1_000;
    const hourly = listen.take("ip");
    expect(hourly.ok).toBe(false);
    if (!hourly.ok) expect(hourly.retryAfterSec).toBeGreaterThan(0);
    // Another IP is unaffected by the first IP's hour limit.
    expect(listen.take("ip2").ok).toBe(true);

    // The shared daily counter: 1 (first) + 59 more + ip2 = 61 so far.
    expect(daily.count).toBe(61);
  });

  it("a listen request uses up the same daily budget as a check", () => {
    let t = 0;
    const daily = createDailyCounter();
    const check = createRateLimiter({ perIp: 10, windowMs: 600_000, dailyCap: 5 }, () => t, { daily });
    const listen = createListenLimiter({ per10s: 1, perHour: 60, dailyCap: 5 }, () => t, { daily });
    for (let i = 0; i < 4; i++) {
      t += 1000;
      expect(check.take(`c${i}`).ok).toBe(true);
    }
    t += 1000;
    expect(listen.take("l").ok).toBe(true); // 5 of 5
    t += 1000;
    const over = check.take("c9");
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.reason).toBe("daily");
    const overListen = listen.take("l2");
    expect(overListen.ok).toBe(false);
    if (!overListen.ok) expect(overListen.reason).toBe("daily");
  });
});

describe("/api/listen route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const req = (lang = "en") =>
    new Request("http://localhost/api/listen", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.77" },
      body: JSON.stringify({ transcript: "hello this is a test call", lang }),
    });

  it("is disabled by LIVE_MODEL=off", async () => {
    vi.stubEnv("LIVE_MODEL", "off");
    vi.resetModules();
    const { POST } = await import("../app/api/listen/route.ts");
    const res = await POST(req());
    expect(res.status).toBe(503);
    expect(((await res.json()) as { code: string }).code).toBe("model_off");
  });

  it("rejects an empty transcript", async () => {
    vi.resetModules();
    const { POST } = await import("../app/api/listen/route.ts");
    const res = await POST(
      new Request("http://localhost/api/listen", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript: "  " }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("limits to 1 per 10 s per IP with the localized message", async () => {
    vi.stubEnv("LIVE_MODEL", "");
    vi.stubEnv("LISTEN_PER_10S", "1");
    vi.stubEnv("FIREWORKS_API_KEY", ""); // no key: the first call stops at 503, but it counted
    vi.resetModules();
    const { POST } = await import("../app/api/listen/route.ts");
    const first = await POST(req("en"));
    expect(first.status).toBe(503);
    const second = await POST(req("es"));
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBeTruthy();
    const body = (await second.json()) as { error: string; code: string };
    expect(body.code).toBe("rate_limited");
    expect(body.error).toBe("Hay demasiadas revisiones en este momento. Inténtelo de nuevo en unos minutos.");
  });
});
