import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runCheck } from "../src/lib/check-flow.ts";
import type { ChatClient, ChatRequestBody } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";
import type { Reading } from "../src/lib/schema.ts";

const NOW = new Date("2026-12-17T00:00:00Z");

function rdap(registrationDate: string): Response {
  return new Response(
    JSON.stringify({ events: [{ eventAction: "registration", eventDate: registrationDate }] }),
    { status: 200 },
  );
}

const IANA_BOOTSTRAP = {
  services: [[["example", "com", "org"], ["https://rdap.registry.test/v1/"]]],
};

/** Fake fetch that serves the IANA bootstrap and delegates the rest. */
function registryFetch(
  handler: (url: string) => Response | Promise<Response> = () => rdap("2015-01-01T00:00:00Z"),
): FetchLike {
  return vi.fn(async (url: string) => {
    if (url === "https://data.iana.org/rdap/dns.json") {
      return new Response(JSON.stringify(IANA_BOOTSTRAP), { status: 200 });
    }
    return handler(url);
  });
}

const oldFetch: FetchLike = registryFetch();

beforeEach(() => {
  resetRdapBootstrapCache();
});

function fakeClient(content: unknown, calls?: ChatRequestBody[]): ChatClient {
  return async (body) => {
    calls?.push(body);
    return {
      ok: true,
      content: typeof content === "string" ? content : JSON.stringify(content),
    };
  };
}

const TEXT =
  "Hi Grandma, it's me. Can you buy $500 in Apple gift cards and send me the codes? I'll explain later, please don't tell Mom.";

const READING: Reading = {
  scam_type: "gift_card",
  stage: "payment_request",
  red_flags: [
    { quote: "buy $500 in Apple gift cards", why: "Asks for gift cards" },
    { quote: "this quote is not in the message at all", why: "Fabricated" },
  ],
  money_requested: "$500",
  payment_method: "gift_card",
  urls: [],
  phones: [],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("runCheck", () => {
  it("returns the full result with verified quotes, verdict, tracker and actions", async () => {
    const outcome = await runCheck(
      { text: TEXT, lang: "en" },
      { client: fakeClient(READING), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    const b = outcome.body;

    expect(b.verdict.level).toBe("high_risk");
    expect(b.verdict.partial).toBe(false);
    expect(b.verdict.reasons.map((r) => r.rule)).toContain("pattern:gift_card");

    // One real quote kept, one fabricated quote dropped.
    expect(b.verified_flags).toHaveLength(1);
    expect(b.verified_flags[0].quote).toBe("buy $500 in Apple gift cards");
    expect(b.dropped_quotes).toBe(1);

    // Tracker is mapped and localized.
    expect(b.tracker?.scam_type).toBe("gift_card");
    expect(b.tracker?.currentIndex).toBe(0);
    expect(b.tracker?.stages).toHaveLength(2);

    // Fixed actions, not model-written.
    expect(b.actions).toContain("Stop all payments and replies.");
    expect(b.timings.total_ms).toBeGreaterThanOrEqual(0);
    expect(b.timings.reading_ms).not.toBeNull();
  });

  it("uses the requested language for verdict, reasons, actions and the model prompt", async () => {
    const calls: ChatRequestBody[] = [];
    const outcome = await runCheck(
      { text: TEXT, lang: "zh" },
      { client: fakeClient(READING, calls), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    expect(outcome.body.lang).toBe("zh");
    expect(outcome.body.verdict.title).toBe("高风险");
    expect(outcome.body.actions[0]).toBe("停止一切付款和回复。");
    expect(outcome.body.verdict.reasons.every((r) => r.text.length > 0)).toBe(true);
    // The model was asked to write "why" in Chinese.
    const system = calls[0].messages.find((m) => m.role === "system")!;
    expect(system.content).toContain("Simplified Chinese");
  });

  it("defaults lang to en", async () => {
    const outcome = await runCheck(
      { text: TEXT },
      { client: fakeClient(READING), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status === 200) expect(outcome.body.lang).toBe("en");
  });

  it("rejects invalid input with 400", async () => {
    const deps = { client: fakeClient(READING), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] };
    expect((await runCheck({}, deps)).status).toBe(400);
    expect((await runCheck({ text: "" }, deps)).status).toBe(400);
    expect((await runCheck({ text: "   " }, deps)).status).toBe(400);
    expect((await runCheck({ text: "x".repeat(8001) }, deps)).status).toBe(400);
    expect((await runCheck({ text: "hello", lang: "fr" }, deps)).status).toBe(400);
    expect((await runCheck(null, deps)).status).toBe(400);
    // Exactly 8,000 characters is accepted.
    expect((await runCheck({ text: "x".repeat(8000) }, deps)).status).toBe(200);
  });

  it("still returns a verdict from patterns + domains when the model call fails (partial)", async () => {
    const failing: ChatClient = async () => ({ ok: false, status: 500, message: "boom" });
    const outcome = await runCheck(
      { text: TEXT },
      { client: failing, fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    expect(outcome.body.verdict.partial).toBe(true);
    expect(outcome.body.verdict.level).toBe("high_risk");
    expect(outcome.body.verified_flags).toEqual([]);
    expect(outcome.body.tracker).toBeNull();
    expect(outcome.body.timings.reading_ms).toBeNull();
  });

  it("checks extra domains the model found that the raw-text regex missed", async () => {
    const fetchFn: FetchLike = registryFetch((url) =>
      url.includes("hidden-site.example") ? rdap("2026-12-10T00:00:00Z") : rdap("2015-01-01T00:00:00Z"),
    );
    const reading: Reading = {
      ...READING,
      red_flags: [{ quote: "buy $500 in Apple gift cards", why: "Asks for gift cards" }],
      urls: ["https://www.hidden-site.example/claim"],
    };
    const outcome = await runCheck(
      { text: "Please buy gift cards for me" },
      { client: fakeClient(reading), fetch: fetchFn, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    const domainEv = outcome.body.evidence.find((e) => e.check === "domain_age:hidden-site.example");
    expect(domainEv?.status).toBe("flag");
    // New domain + scam_type != none → high_risk with the specific reason.
    expect(outcome.body.verdict.reasons.map((r) => r.rule)).toContain("new_domain_with_scam_type");
  });

  it("returns level reported when the message contains a domain from the real DFPI snapshot", async () => {
    const harmless: Reading = {
      scam_type: "none",
      stage: null,
      red_flags: [],
      money_requested: null,
      payment_method: "none",
      urls: [],
      phones: [],
    };
    // Uses the real data/dfpi-snapshot.json (no dfpiSnapshot override).
    const outcome = await runCheck(
      { text: "Sign up at grokai-network.net today and start trading", lang: "en" },
      { client: fakeClient(harmless), fetch: registryFetch(), now: () => NOW },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    expect(outcome.body.verdict.level).toBe("reported");
    expect(outcome.body.verdict.explanation).toContain("state scam tracker");
    expect(outcome.body.verdict.reasons.map((r) => r.rule)).toContain("dfpi_match");
    const dfpiEv = outcome.body.evidence.find((e) => e.check.startsWith("dfpi_tracker:"));
    expect(dfpiEv?.detail).toContain("Listed in California DFPI's Crypto Scam Tracker (from consumer complaints)");
    expect(dfpiEv?.source).toMatch(/^https:\/\/dfpi\.ca\.gov\//);
  });

  it("returns no_signs for a harmless message with an old domain", async () => {
    const harmless: Reading = {
      scam_type: "none",
      stage: null,
      red_flags: [],
      money_requested: null,
      payment_method: "none",
      urls: [],
      phones: [],
    };
    const outcome = await runCheck(
      { text: "Your package was delivered today. Track at ups.com" },
      { client: fakeClient(harmless), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    expect(outcome.body.verdict.level).toBe("no_signs");
    expect(outcome.body.actions).toEqual(["No scam signs found. If unsure, call the company on a number you trust."]);
  });

  it("never logs the pasted text", async () => {
    const spies = [
      vi.spyOn(console, "log").mockImplementation(() => {}),
      vi.spyOn(console, "error").mockImplementation(() => {}),
      vi.spyOn(console, "warn").mockImplementation(() => {}),
      vi.spyOn(console, "info").mockImplementation(() => {}),
    ];
    const secretProbe = "PRIVATE-PROBE-9z8y7x please buy gift cards";
    await runCheck(
      { text: secretProbe },
      { client: fakeClient(READING), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    for (const spy of spies) {
      const args = spy.mock.calls.flat().map(String).join(" ");
      expect(args).not.toContain("PRIVATE-PROBE-9z8y7x");
    }
  });
});

describe("runCheck: corroborating ask evidence", () => {
  const NONE: Reading = {
    scam_type: "none",
    stage: null,
    red_flags: [],
    money_requested: null,
    payment_method: "none",
    urls: [],
    phones: [],
  };

  it("hides a pay/send ask that did not change the verdict", async () => {
    const out = await runCheck(
      { text: "Can you send me $20 for the pizza tonight?" },
      { client: fakeClient(NONE), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.verdict.level).toBe("no_signs");
    expect(out.body.evidence.some((e) => e.check === "pattern:pay_or_login_ask")).toBe(false);
  });

  it("shows the ask when it raised the verdict to high risk", async () => {
    const text = "Your toll is unpaid. Pay the $6.85 balance today or a fine is added.";
    const reading: Reading = {
      ...NONE,
      scam_type: "fake_toll_delivery",
      red_flags: [
        { quote: "Your toll is unpaid", why: "Unexpected toll notice" },
        { quote: "or a fine is added", why: "Threat" },
      ],
    };
    const out = await runCheck(
      { text },
      { client: fakeClient(reading), fetch: oldFetch, now: () => NOW, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.verdict.level).toBe("high_risk");
    expect(out.body.verdict.reasons.map((r) => r.rule)).toContain("flags_with_ask");
    expect(out.body.evidence.some((e) => e.check === "pattern:pay_or_login_ask")).toBe(true);
  });
});
