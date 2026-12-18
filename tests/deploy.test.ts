import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clientIp,
  createRateLimiter,
  liveModelOff,
  rateLimitConfigFromEnv,
} from "../src/lib/rate-limit.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import type { ChatClient } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";
import nextConfig, { SECURITY_HEADERS } from "../next.config.ts";

const MIN = 60_000;
const headers = (h: Record<string, string>) => new Headers(h);

describe("rate limiter", () => {
  it("allows 10 per IP per 10 minutes, then refuses with a retry time", () => {
    let t = Date.parse("2026-12-18T10:00:00Z");
    const rl = createRateLimiter({ perIp: 10, windowMs: 10 * MIN, dailyCap: 500 }, () => t);
    for (let i = 0; i < 10; i++) expect(rl.take("1.2.3.4").ok).toBe(true);
    const no = rl.take("1.2.3.4");
    expect(no).toEqual({ ok: false, reason: "per_ip", retryAfterSec: 600 });
    // Another IP is unaffected.
    expect(rl.take("5.6.7.8").ok).toBe(true);
    // After the window slides past the first hit, one more is allowed.
    t += 10 * MIN;
    expect(rl.take("1.2.3.4").ok).toBe(true);
  });

  it("a refused request doesn't count against the IP", () => {
    let t = 0;
    const rl = createRateLimiter({ perIp: 2, windowMs: MIN, dailyCap: 0 }, () => t);
    rl.take("a");
    rl.take("a");
    for (let i = 0; i < 5; i++) expect(rl.take("a").ok).toBe(false);
    t = MIN;
    expect(rl.take("a").ok).toBe(true);
  });

  it("has a global daily cap that resets at midnight UTC", () => {
    let t = Date.parse("2026-12-18T23:59:00Z");
    const rl = createRateLimiter({ perIp: 0, windowMs: MIN, dailyCap: 3 }, () => t);
    expect(rl.take("a").ok).toBe(true);
    expect(rl.take("b").ok).toBe(true);
    expect(rl.take("c").ok).toBe(true);
    const no = rl.take("d");
    expect(no.ok).toBe(false);
    if (!no.ok) {
      expect(no.reason).toBe("daily");
      expect(no.retryAfterSec).toBe(60);
    }
    t = Date.parse("2026-12-19T00:00:01Z");
    expect(rl.take("d").ok).toBe(true);
  });

  it("0 disables a limit, and the share limiter can skip the daily cap", () => {
    const open = createRateLimiter({ perIp: 0, windowMs: MIN, dailyCap: 0 });
    for (let i = 0; i < 100; i++) expect(open.take("x").ok).toBe(true);
    const share = createRateLimiter({ perIp: 100, windowMs: MIN, dailyCap: 1 }, Date.now, { useDailyCap: false });
    for (let i = 0; i < 5; i++) expect(share.take("x").ok).toBe(true);
  });

  it("keeps memory bounded", () => {
    const rl = createRateLimiter({ perIp: 1, windowMs: MIN, dailyCap: 0, maxTrackedIps: 3 });
    for (const ip of ["a", "b", "c", "d"]) rl.take(ip);
    // "a" was dropped as the least recently used, so it gets a fresh bucket.
    expect(rl.take("a").ok).toBe(true);
    expect(rl.take("d").ok).toBe(false);
  });

  it("reads its numbers from env, with defaults 10 / 10 min / 500", () => {
    expect(rateLimitConfigFromEnv({})).toEqual({ perIp: 10, windowMs: 10 * MIN, dailyCap: 500 });
    expect(
      rateLimitConfigFromEnv({ RATE_LIMIT_PER_IP: "3", RATE_LIMIT_WINDOW_MINUTES: "1", RATE_LIMIT_DAILY: "50" }),
    ).toEqual({ perIp: 3, windowMs: MIN, dailyCap: 50 });
    expect(rateLimitConfigFromEnv({ RATE_LIMIT_PER_IP: "abc" }).perIp).toBe(10);
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for entry", () => {
    expect(clientIp(headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(headers({ "x-forwarded-for": "2001:db8::1" }))).toBe("2001:db8::1");
  });

  it("ignores junk and falls back to x-real-ip, then 'unknown'", () => {
    expect(clientIp(headers({ "x-forwarded-for": "<script>", "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(headers({ "x-forwarded-for": "a".repeat(80) }))).toBe("unknown");
    expect(clientIp(headers({}))).toBe("unknown");
  });
});

describe("kill switch (LIVE_MODEL=off)", () => {
  it("is read from env", () => {
    expect(liveModelOff({ LIVE_MODEL: "off" })).toBe(true);
    expect(liveModelOff({ LIVE_MODEL: " OFF " })).toBe(true);
    expect(liveModelOff({ LIVE_MODEL: "on" })).toBe(false);
    expect(liveModelOff({})).toBe(false);
  });

  it("skips the model entirely and still runs the code checks (partial mode)", async () => {
    resetRdapBootstrapCache();
    const client = vi.fn() as unknown as ChatClient;
    const fetchFn: FetchLike = async () => new Response(JSON.stringify({ services: [] }), { status: 200 });
    const out = await runCheck(
      { text: "Buy two Target gift cards and send me the codes." },
      { client, fetch: fetchFn, dfpiSnapshot: [], modelOff: true },
    );
    expect(client).not.toHaveBeenCalled();
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.verdict.partial).toBe(true);
    expect(out.body.verdict.level).toBe("high_risk"); // gift_card pattern, code-checked
    expect(out.body.models.reading).toBeNull();
  });

  it("refuses screenshots with a plain 503", async () => {
    const visionClient = vi.fn() as unknown as ChatClient;
    const out = await runCheck({ image: "iVBORw0KGgo=" }, { visionClient, modelOff: true });
    expect(out.status).toBe(503);
    expect(visionClient).not.toHaveBeenCalled();
  });
});

describe("/api/check route limit", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("answers 429 with a localized message and Retry-After once the IP is over", async () => {
    vi.stubEnv("RATE_LIMIT_PER_IP", "1");
    vi.stubEnv("LIVE_MODEL", "off");
    vi.resetModules();
    const { POST } = await import("../app/api/check/route.ts");
    const req = () =>
      new Request("http://localhost/api/check", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2.50" },
        body: JSON.stringify({ text: "", lang: "es" }),
      });
    const first = await POST(req());
    expect(first.status).toBe(400); // empty text, but it counted
    const second = await POST(req());
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBeTruthy();
    const body = (await second.json()) as { error: string; code: string };
    expect(body.code).toBe("rate_limited");
    expect(body.error).toBe("Hay demasiadas revisiones en este momento. Inténtelo de nuevo en unos minutos.");
  });

  it("allows enough time for a screenshot check, within the Hobby maximum", async () => {
    const route = await import("../app/api/check/route.ts");
    expect(route.maxDuration).toBeGreaterThanOrEqual(30);
    expect(route.maxDuration).toBeLessThanOrEqual(300);
  });
});

describe("security headers", () => {
  it("are applied to every path and keep the microphone available", async () => {
    const rules = await nextConfig.headers!();
    expect(rules[0].source).toBe("/:path*");
    const byKey = Object.fromEntries(SECURITY_HEADERS.map((h) => [h.key, h.value]));
    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["Referrer-Policy"]).toBeTruthy();
    expect(byKey["Content-Security-Policy"]).toBe("frame-ancestors 'none'");
    expect(byKey["Permissions-Policy"]).toContain("microphone=(self)");
  });
});
