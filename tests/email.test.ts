import { describe, expect, it } from "vitest";
import {
  emailChecks,
  findOrgClaim,
  isFreeMailDomain,
  parseAddressField,
  parseEmail,
} from "../src/lib/email.ts";
import { decide } from "../src/lib/verdict.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import type { ChatClient } from "../src/lib/read.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";

// All fictional: .example domains, no real people.
const SPOOF = `From: Valley Bank Security <valleybank.alerts@gmail.com>
Reply-To: help@valley-secure-desk.example
Subject: Your account is on hold

Dear customer,
We noticed unusual sign-ins. Confirm your password at https://valley-verify.example/login within 24 hours.

Valley Bank Security Team`;

const PERSONAL = `From: Jamie Rivera <jamie.rivera@gmail.com>
Subject: Dinner Sunday?

Hi! Are you free Sunday? I went by the bank earlier and saw your favorite bakery is open again.
See you soon,
Jamie`;

describe("parseAddressField", () => {
  it("handles Name <addr>, quoted names, bare addresses and (Name)", () => {
    expect(parseAddressField("Valley Bank <Alerts@ValleyBank.example>")).toEqual({
      name: "Valley Bank",
      address: "alerts@valleybank.example",
    });
    expect(parseAddressField('"Help Desk" <help@desk.example>')).toEqual({
      name: "Help Desk",
      address: "help@desk.example",
    });
    expect(parseAddressField("someone@mail.example")).toEqual({
      name: null,
      address: "someone@mail.example",
    });
    expect(parseAddressField("someone@mail.example (Some One)")).toEqual({
      name: "Some One",
      address: "someone@mail.example",
    });
  });
});

describe("parseEmail", () => {
  it("parses From, Reply-To, Subject and body link domains", () => {
    const e = parseEmail(SPOOF);
    expect(e.fromName).toBe("Valley Bank Security");
    expect(e.fromAddress).toBe("valleybank.alerts@gmail.com");
    expect(e.fromDomain).toBe("gmail.com");
    expect(e.replyToAddress).toBe("help@valley-secure-desk.example");
    expect(e.replyToDomain).toBe("valley-secure-desk.example");
    expect(e.subject).toBe("Your account is on hold");
    expect(e.linkDomains).toEqual(["valley-verify.example"]);
    expect(e.body).not.toContain("From:");
  });

  it("accepts 'Reply to:' spelling and a bare 'Name <addr>' line with no From:", () => {
    const e = parseEmail(`Acme Billing <billing@acme.example>\nReply to: pay@other.example\n\nHello`);
    expect(e.fromAddress).toBe("billing@acme.example");
    expect(e.fromName).toBe("Acme Billing");
    expect(e.replyToDomain).toBe("other.example");
  });

  it("does not take a From: line deep in a quoted thread as the sender", () => {
    const quoted = ["Hello", ...Array.from({ length: 30 }, () => "..."), "From: Bank <x@gmail.com>"].join("\n");
    expect(parseEmail(quoted).fromAddress).toBeNull();
  });

  it("leaves everything null when there is no sender at all", () => {
    const e = parseEmail("Just some text with a link to shop.example");
    expect(e.fromAddress).toBeNull();
    expect(e.fromDomain).toBeNull();
    expect(e.linkDomains).toEqual(["shop.example"]);
  });

  it("does not count email addresses in the body as links", () => {
    const e = parseEmail("From: a@one.example\n\nWrite to me at b@two.example");
    expect(e.linkDomains).toEqual([]);
  });
});

describe("free mail + org claim", () => {
  it("knows the free-mail domains, including subdomains", () => {
    expect(isFreeMailDomain("gmail.com")).toBe(true);
    expect(isFreeMailDomain("icloud.com")).toBe(true);
    expect(isFreeMailDomain("mail.yahoo.com")).toBe(true);
    expect(isFreeMailDomain("valleybank.example")).toBe(false);
    expect(isFreeMailDomain(null)).toBe(false);
  });

  it("finds an org claim in the display name, subject or signature", () => {
    expect(findOrgClaim(parseEmail(SPOOF))).toBe("Bank");
    expect(findOrgClaim(parseEmail("From: Amazon Support <amz@outlook.com>\n\nhi"))).toBe("Amazon");
    expect(
      findOrgClaim(parseEmail("From: x <x@aol.com>\nSubject: Refund\n\nHello\nCustomer Service")),
    ).toBe("Customer Service");
  });

  it("does not see an org claim in a personal email that mentions the bank in passing", () => {
    expect(findOrgClaim(parseEmail(PERSONAL))).toBeNull();
    // A person named Chase is not the bank.
    expect(findOrgClaim(parseEmail("From: Chase Lee <chase.lee@gmail.com>\n\nSee you!\nThanks,\nChase"))).toBeNull();
    expect(findOrgClaim(parseEmail("From: Chase Bank Alerts <alerts.chase@gmail.com>\n\nhi"))).toBe("Bank");
  });
});

describe("emailChecks", () => {
  it("flags Reply-To on a different domain and free mail claiming a bank", () => {
    const checks = emailChecks(parseEmail(SPOOF)).map((c) => c.check);
    expect(checks).toEqual(["email:reply_to_mismatch", "email:free_mail_claims_org"]);
  });

  it("flags nothing on a personal email from a free-mail address", () => {
    expect(emailChecks(parseEmail(PERSONAL))).toEqual([]);
  });

  it("does not flag Reply-To on a subdomain of the same domain", () => {
    const e = parseEmail("From: News <news@shop.example>\nReply-To: help@support.shop.example\n\nSale");
    expect(emailChecks(e)).toEqual([]);
  });

  it("does not flag a company sending from its own domain", () => {
    const e = parseEmail("From: Valley Bank <alerts@valleybank.example>\n\nYour statement is ready.");
    expect(emailChecks(e)).toEqual([]);
  });

  it("flags nothing when no sender address could be parsed", () => {
    expect(emailChecks(parseEmail("Reply-To: x@other.example\n\nBank notice"))).toEqual([]);
  });
});

describe("decide with email flags", () => {
  const ev = (check: string) => ({ check, status: "flag" as const, detail: check, source: "t", ms: 0 });
  const none = { scam_type: "none" as const, stage: null, red_flags: [] };

  it("an email flag alone gives careful", () => {
    const v = decide(none, [ev("email:reply_to_mismatch")]);
    expect(v.level).toBe("careful");
    expect(v.reasons.map((r) => r.rule)).toEqual(["email:reply_to_mismatch"]);
  });

  it("an email flag plus a scam type gives high risk", () => {
    const v = decide({ ...none, scam_type: "bank_impersonation" }, [ev("email:free_mail_claims_org")]);
    expect(v.level).toBe("high_risk");
    expect(v.reasons.map((r) => r.rule)).toEqual([
      "email_sender_with_scam_type",
      "email:free_mail_claims_org",
    ]);
  });
});

describe("runCheck in email mode", () => {
  const fetchFn: FetchLike = async (url: string) =>
    url === "https://data.iana.org/rdap/dns.json"
      ? new Response(JSON.stringify({ services: [] }), { status: 200 })
      : new Response("{}", { status: 404 });
  const NONE_READING = {
    scam_type: "none",
    stage: null,
    red_flags: [],
    money_requested: null,
    payment_method: "none",
    urls: [],
    phones: [],
  };

  it("returns the parsed sender and the email flags, and sends the link to the model", async () => {
    resetRdapBootstrapCache();
    const seen: string[] = [];
    const client: ChatClient = async (body) => {
      seen.push(String(body.messages[1].content));
      return { ok: true, content: JSON.stringify(NONE_READING) };
    };
    const out = await runCheck(
      { text: SPOOF, mode: "email", link: "https://valley-pay.example/x" },
      { client, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.mode).toBe("email");
    expect(out.body.email?.from_domain).toBe("gmail.com");
    expect(out.body.email?.reply_to_domain).toBe("valley-secure-desk.example");
    expect(out.body.email?.link_domains).toEqual(["valley-verify.example", "valley-pay.example"]);
    const checks = out.body.evidence.map((e) => e.check);
    expect(checks).toContain("email:reply_to_mismatch");
    expect(checks).toContain("email:free_mail_claims_org");
    // Sender and link domains go through the RDAP age check.
    expect(checks).toContain("domain_age:gmail.com");
    expect(checks).toContain("domain_age:valley-pay.example");
    expect(seen[0]).toContain("Link from the email: https://valley-pay.example/x");
    expect(out.body.verdict.level).not.toBe("no_signs");
  });

  it("text mode ignores email parsing", async () => {
    resetRdapBootstrapCache();
    const client: ChatClient = async () => ({ ok: true, content: JSON.stringify(NONE_READING) });
    const out = await runCheck({ text: SPOOF }, { client, fetch: fetchFn, dfpiSnapshot: [] });
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.mode).toBe("text");
    expect(out.body.email).toBeUndefined();
    expect(out.body.evidence.some((e) => e.check.startsWith("email:"))).toBe(false);
  });
});

describe("domain extraction with email addresses", () => {
  it("does not read an address's local part as a domain", async () => {
    const { collectDomains } = await import("../src/lib/evidence/domain.ts");
    expect(collectDomains("Write to valleybank.alerts@gmail.com or visit shop.example", [])).toEqual([
      "gmail.com",
      "shop.example",
    ]);
  });

  it("lists email flags as supporting reasons when a pattern already gives high risk", () => {
    const ev = (check: string) => ({ check, status: "flag" as const, detail: check, source: "t", ms: 0 });
    const v = decide({ scam_type: "none", stage: null, red_flags: [] }, [
      ev("pattern:gift_card"),
      ev("email:reply_to_mismatch"),
    ]);
    expect(v.level).toBe("high_risk");
    expect(v.reasons.map((r) => r.rule)).toEqual(["pattern:gift_card", "email:reply_to_mismatch"]);
  });
});
