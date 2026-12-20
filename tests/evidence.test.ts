import { CORROBORATING_PATTERNS } from "../src/lib/verdict.ts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  checkDomainAge,
  collectDomains,
  extractDomainCandidates,
  registrableDomain,
  resetRdapBootstrapCache,
  type FetchLike,
} from "../src/lib/evidence/domain.ts";
import { DETECTORS, detectPatterns } from "../src/lib/evidence/patterns.ts";
import { checkDfpi, loadDfpiSnapshot, type DfpiEntry } from "../src/lib/evidence/dfpi.ts";
import { gatherEvidence } from "../src/lib/evidence/index.ts";

type Message = {
  id: string;
  text: string;
  label: "scam" | "legit";
  scam_type: string;
  stage: string;
  source: string;
};

const messages: Message[] = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "data/messages.json"), "utf-8"),
);
const fixture: DfpiEntry[] = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "data/dfpi-fixture.json"), "utf-8"),
);

const NOW = new Date("2026-12-17T00:00:00Z");

function rdapResponse(registrationDate: string): Response {
  return new Response(
    JSON.stringify({
      events: [
        { eventAction: "last changed", eventDate: "2026-01-01T00:00:00Z" },
        { eventAction: "registration", eventDate: registrationDate },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

const IANA_BOOTSTRAP = {
  services: [[["example", "com", "org"], ["https://rdap.registry.test/v1/"]]],
};

function fakeFetch(handler: (url: string) => Promise<Response> | Response): FetchLike {
  return vi.fn(async (url: string) => {
    if (url === "https://data.iana.org/rdap/dns.json") {
      return new Response(JSON.stringify(IANA_BOOTSTRAP), { status: 200 });
    }
    return handler(url);
  });
}

beforeEach(() => {
  resetRdapBootstrapCache();
});

describe("domain extraction", () => {
  it("finds domains and URLs in raw text", () => {
    const text = "Visit vaultpath-invest.example or https://sub.parcel-redelivery.example/pay now.";
    const found = extractDomainCandidates(text).map(registrableDomain);
    expect(found).toContain("vaultpath-invest.example");
    expect(found).toContain("parcel-redelivery.example");
  });

  it("reduces to the registrable domain with the last-two-labels rule", () => {
    expect(registrableDomain("a.b.example.com")).toBe("example.com");
    expect(registrableDomain("example.com")).toBe("example.com");
  });

  it("collects unique domains from text and reading urls", () => {
    const domains = collectDomains("Go to foo.example and bar.example", [
      "foo.example",
      "https://www.baz.example/x",
    ]);
    expect(domains.sort()).toEqual(["bar.example", "baz.example", "foo.example"]);
  });
});

describe("checkDomainAge (RDAP via IANA bootstrap, fake fetch)", () => {
  it("flags a domain registered under 90 days ago and queries the registry directly", async () => {
    const fetchFn = fakeFetch(() => rdapResponse("2026-12-10T00:00:00Z"));
    const result = await checkDomainAge("new-site.example", { fetch: fetchFn, now: () => NOW });
    expect(result.status).toBe("flag");
    expect(result.check).toBe("domain_age:new-site.example");
    expect(result.source).toBe("RDAP registration date");
    expect(result.detail).toContain("7 days ago");
    // Bootstrap first, then the registry server for the TLD — not rdap.org.
    const urls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(urls[0]).toBe("https://data.iana.org/rdap/dns.json");
    expect(urls[1]).toBe("https://rdap.registry.test/v1/domain/new-site.example");
    const init = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[1][1] as RequestInit;
    expect(String((init.headers as Record<string, string>)["User-Agent"])).toContain("SecondLook/0.1");
  });

  it("returns ok for a domain older than 90 days", async () => {
    const fetchFn = fakeFetch(() => rdapResponse("2020-01-01T00:00:00Z"));
    const result = await checkDomainAge("old-site.example", { fetch: fetchFn, now: () => NOW });
    expect(result.status).toBe("ok");
    expect(result.detail).toContain("2020-01-01");
  });

  it("returns unknown (never a flag) on 404 with human wording and technical source", async () => {
    const fetchFn = fakeFetch(() => new Response("{}", { status: 404 }));
    const result = await checkDomainAge("missing.example", { fetch: fetchFn, now: () => NOW });
    expect(result.status).toBe("unknown");
    expect(result.detail).toBe("No registration record found for missing.example");
    expect(result.source).toBe("RDAP: HTTP 404");
  });

  it("returns unknown (never a flag) on timeout / network error", async () => {
    const fetchFn = fakeFetch(() => Promise.reject(new DOMException("timeout", "TimeoutError")));
    const result = await checkDomainAge("slow.example", { fetch: fetchFn, now: () => NOW });
    expect(result.status).toBe("unknown");
    expect(result.detail).toBe("Couldn't check slow.example right now");
    expect(result.source).toContain("RDAP");
  });

  it("returns unknown when RDAP has no registration event", async () => {
    const fetchFn = fakeFetch(() => new Response(JSON.stringify({ events: [] }), { status: 200 }));
    const result = await checkDomainAge("nodate.example", { fetch: fetchFn, now: () => NOW });
    expect(result.status).toBe("unknown");
    expect(result.detail).toBe("Couldn't check nodate.example right now");
  });

  it("returns unknown for a TLD with no registry server in the bootstrap", async () => {
    const fetchFn = fakeFetch(() => rdapResponse("2026-12-10T00:00:00Z"));
    const result = await checkDomainAge("foo.unknowntld", { fetch: fetchFn, now: () => NOW });
    expect(result.status).toBe("unknown");
    expect(result.detail).toBe("Couldn't check foo.unknowntld right now");
  });

  it("returns unknown when the bootstrap itself is unreachable", async () => {
    const fetchFn: FetchLike = vi.fn(async () => Promise.reject(new Error("offline")));
    const result = await checkDomainAge("new-site.example", { fetch: fetchFn, now: () => NOW });
    expect(result.status).toBe("unknown");
    expect(result.detail).toBe("Couldn't check new-site.example right now");
  });

  it("caches the bootstrap across calls", async () => {
    const fetchFn = fakeFetch(() => rdapResponse("2020-01-01T00:00:00Z"));
    await checkDomainAge("a.example", { fetch: fetchFn, now: () => NOW });
    await checkDomainAge("b.example", { fetch: fetchFn, now: () => NOW });
    const urls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(urls.filter((u) => u === "https://data.iana.org/rdap/dns.json")).toHaveLength(1);
  });
});

describe("pattern detectors", () => {
  const hitsFor = (text: string) => detectPatterns(text).map((h) => h.check);

  it("has the 11 deterministic detectors", () => {
    expect(DETECTORS.map((d) => d.rule).sort()).toEqual(
      [
        "authority_claim",
        "code_request",
        "pay_or_login_ask",
        "crypto_atm_qr",
        "dont_tell_others",
        "gift_card",
        "remote_access_app",
        "safe_account",
        "tight_deadline",
        "wire_transfer",
        "withdrawal_fee",
      ].sort(),
    );
  });

  it.each([
    ["gift_card", "Please buy $500 in Apple gift cards and send me the codes."],
    ["crypto_atm_qr", "Go to the nearest Bitcoin ATM and scan this QR code."],
    ["crypto_atm_qr", "Deposit cash using the QR code in the wallet app."],
    ["wire_transfer", "Please wire transfer the money today."],
    ["wire_transfer", "Please wire it today and I'll pay you back."],
    ["withdrawal_fee", "You must pay the 10% withdrawal tax of $8,640 before release."],
    ["withdrawal_fee", "A deposit is required to verify your identity before withdrawal."],
    ["remote_access_app", "Install AnyDesk so our technician can help you."],
    ["remote_access_app", "Allow our remote support team to connect."],
    ["dont_tell_others", "Please don't tell Mom, I'll explain later."],
    ["dont_tell_others", "Do not tell your bank or family about this."],
    ["safe_account", "Move your money to a safe account using Zelle."],
    ["code_request", "Reply with your one-time code to cancel the payment."],
    ["code_request", "Send the code we just texted to your phone to this number."],
    ["tight_deadline", "Pay within 24 hours or late fees will be added."],
    ["tight_deadline", "Your device will be locked in 2 hours."],
  ])("detects %s in a scam phrase: %s", (rule, text) => {
    expect(hitsFor(text)).toContain(`pattern:${rule}`);
  });

  it("returns the exact matched substring from the input", () => {
    const text = "Hi Grandma, can you buy $500 in Apple gift cards today?";
    const [hit] = detectPatterns(text);
    expect(hit.detail).toContain('"gift cards"');
    expect(text).toContain("gift cards");
  });

  // Tricky negatives from the 10 tricky legit messages (L21-L30).
  it("does not trigger on a real fraud alert that says 'never share your code'", () => {
    const l21 = messages.find((m) => m.id === "L21")!;
    const l27 = messages.find((m) => m.id === "L27")!;
    expect(detectPatterns(l21.text)).toEqual([]);
    expect(detectPatterns(l27.text)).toEqual([]);
  });

  it("does not trigger on a real bank that says it will never ask to move money to a 'safe account'", () => {
    const l22 = messages.find((m) => m.id === "L22")!;
    expect(detectPatterns(l22.text)).toEqual([]);
  });

  it("does not trigger on the IRS notice that says it never asks for gift cards or wire transfers", () => {
    const l29 = messages.find((m) => m.id === "L29")!;
    expect(detectPatterns(l29.text)).toEqual([]);
  });

  it("does not treat a 2FA code that expires in 10 minutes as a tight deadline", () => {
    const l07 = messages.find((m) => m.id === "L07")!;
    expect(detectPatterns(l07.text)).toEqual([]);
  });

  // The negation guard must not suppress "don't worry" / "don't tell your bank".
  it("flags 'Don't worry, just buy the gift cards at Walgreens'", () => {
    const hits = detectPatterns("Don't worry, just buy the gift cards at Walgreens");
    expect(hits.map((h) => h.check)).toContain("pattern:gift_card");
  });

  it("flags 'Don't tell your bank. Go to the Bitcoin ATM on Main St' and triggers dont_tell_others", () => {
    const hits = detectPatterns("Don't tell your bank. Go to the Bitcoin ATM on Main St");
    const checks = hits.map((h) => h.check);
    expect(checks).toContain("pattern:crypto_atm_qr");
    expect(checks).toContain("pattern:dont_tell_others");
  });

  it("still flags a locked device 'in 2 hours' even if a license 'expired' earlier", () => {
    const hits = detectPatterns(
      "Your Windows license has expired and your device will be locked in 2 hours.",
    );
    expect(hits.map((h) => h.check)).toContain("pattern:tight_deadline");
  });

  it("recognizes how people retell a call: 'Bitcoin machine', 'told me not to tell'", () => {
    const rules = (t: string) => detectPatterns(t).map((h) => h.check);
    expect(rules("put the cash in a Bitcoin machine at the gas station")).toContain("pattern:crypto_atm_qr");
    expect(rules("go to a crypto kiosk")).toContain("pattern:crypto_atm_qr");
    expect(rules("told me not to tell my son")).toContain("pattern:dont_tell_others");
    expect(rules("said not to tell anyone")).toContain("pattern:dont_tell_others");
  });

  it("pay_or_login_ask matches asks to pay or give login details, not money mentions", () => {
    const hit = (t: string) => detectPatterns(t).some((h) => h.check === "pattern:pay_or_login_ask");
    expect(hit("Pay the $6.85 balance now at the link.")).toBe(true);
    expect(hit("Please send the release fee today.")).toBe(true);
    expect(hit("Confirm your password at the link below.")).toBe(true);
    expect(hit("Enter your card number to reschedule delivery.")).toBe(true);
    expect(hit("Could you help with my travel fees?")).toBe(true);
    expect(hit("A $4.50 customs fee is required before delivery.")).toBe(true);
    expect(hit("Send it in USDT to the wallet on the platform.")).toBe(true);
    // Mentions of money or statements, not asks:
    expect(hit("Your direct deposit of $1,240.00 has been posted.")).toBe(false);
    expect(hit("You can transfer funds in the app.")).toBe(false);
    expect(hit("Your payment of $50 was received. Thank you.")).toBe(false);
    // Negation guard:
    expect(hit("We will never ask you to send money or confirm your password.")).toBe(false);
  });

  it("pay_or_login_ask reads spelled-out amounts and bail / court costs / lawyer fees (speech recognition)", () => {
    const hit = (t: string) => detectPatterns(t).some((h) => h.check === "pattern:pay_or_login_ask");
    // True: a payment ask with an amount in words, or a bail / court / lawyer money word.
    expect(hit("He wants me to wire two thousand dollars for bail")).toBe(true);
    expect(hit("send five hundred dollars")).toBe(true);
    expect(hit("She said to send a thousand dollars today")).toBe(true);
    expect(hit("You need to pay a few hundred bucks now")).toBe(true);
    expect(hit("They said I need bail money")).toBe(true);
    expect(hit("You must send the bail before tonight")).toBe(true);
    expect(hit("Please pay the court costs today")).toBe(true);
    expect(hit("Wire the lawyer fees to this account")).toBe(true);
    // False: winning money, plain mentions, and the negation guard.
    expect(hit("I won two thousand dollars at bingo")).toBe(false);
    expect(hit("don't send money")).toBe(false);
    expect(hit("He was released on bail this morning.")).toBe(false);
    expect(hit("The lawyer fees were paid last week.")).toBe(false);
    expect(hit("We will never ask you to send money or confirm your password.")).toBe(false);
  });

  it("produces no verdict-raising flags on any of the 30 legitimate messages", () => {
    // Corroborating-only rules (pay/login ask, authority claim) never raise a
    // verdict on their own, so they are allowed to match ordinary messages.
    const corroborating = new Set(CORROBORATING_PATTERNS.map((p) => `pattern:${p}`));
    const falseAlarms = messages
      .filter((m) => m.label === "legit")
      .flatMap((m) => detectPatterns(m.text).map((h) => `${m.id}:${h.check}`))
      .filter((k) => !corroborating.has(k.slice(k.indexOf(":") + 1)));
    expect(falseAlarms).toEqual([]);
  });

  it("flags at least 10 of the 30 scam messages", () => {
    const flagged = messages
      .filter((m) => m.label === "scam")
      .filter((m) => detectPatterns(m.text).length > 0);
    expect(flagged.length).toBeGreaterThanOrEqual(10);
  });
});

describe("DFPI snapshot lookup", () => {
  it("loads the real DFPI snapshot (22 hand-collected entries)", () => {
    const snapshot = loadDfpiSnapshot();
    expect(Array.isArray(snapshot)).toBe(true);
    expect(snapshot.length).toBe(22);
    for (const e of snapshot) {
      expect(e.name.length).toBeGreaterThan(0);
      expect(e.domains.length).toBeGreaterThan(0);
      expect(e.url).toMatch(/^https:\/\/dfpi\.ca\.gov\//);
      expect(e.captured_on).toBe("2026-12-17");
    }
  });

  it("flags a domain match with the entry's url as source", () => {
    const text = "Sign up at vaultpath-invest.example today!";
    const results = checkDfpi(text, { urls: [] }, fixture);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("flag");
    expect(results[0].detail).toContain("VaultPath Trades");
    expect(results[0].source).toBe("https://dfpi.ca.gov/crypto-scams/");
  });

  it("flags a name match", () => {
    const text = "My advisor says QuickFix Remote Support is registered.";
    const results = checkDfpi(text, { urls: [] }, fixture);
    expect(results.map((r) => r.check)).toContain("dfpi_tracker:QuickFix Remote Support");
  });

  it("returns nothing for an empty snapshot or unrelated text", () => {
    expect(checkDfpi("anything vaultpath-invest.example", { urls: [] }, [])).toEqual([]);
    expect(checkDfpi("hello there", { urls: [] }, fixture)).toEqual([]);
  });
});

describe("gatherEvidence", () => {
  it("runs all checks in parallel and returns results plus total ms", async () => {
    const fetchFn = fakeFetch((url) =>
      url.includes("vaultpath-invest.example")
        ? rdapResponse("2026-12-10T00:00:00Z")
        : rdapResponse("2015-01-01T00:00:00Z"),
    );
    const text =
      "Your account on vaultpath-invest.example shows profit! Pay the 10% withdrawal tax of $8,640 within 24 hours.";
    const { results, ms } = await gatherEvidence(
      text,
      { urls: ["vaultpath-invest.example"] },
      { fetch: fetchFn, now: () => NOW, dfpiSnapshot: fixture },
    );
    expect(ms).toBeGreaterThanOrEqual(0);
    const checks = results.map((r) => r.check);
    expect(checks).toContain("domain_age:vaultpath-invest.example");
    expect(checks).toContain("pattern:withdrawal_fee");
    expect(checks).toContain("pattern:tight_deadline");
    expect(checks).toContain("dfpi_tracker:VaultPath Trades");
    const domainResult = results.find((r) => r.check === "domain_age:vaultpath-invest.example")!;
    expect(domainResult.status).toBe("flag");
  });

  it("still returns pattern results when the RDAP fetch fails", async () => {
    const fetchFn = fakeFetch(() => Promise.reject(new Error("network down")));
    const { results } = await gatherEvidence(
      "Buy gift cards now",
      { urls: ["broken.example"] },
      { fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(results.find((r) => r.check === "domain_age:broken.example")?.status).toBe("unknown");
    expect(results.find((r) => r.check === "pattern:gift_card")?.status).toBe("flag");
  });
});
