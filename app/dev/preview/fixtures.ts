import type { CheckResponse } from "../../../src/lib/check-flow.ts";
import { buildActions } from "../../../src/lib/actions.ts";
import {
  getDict,
  reasonText,
  verdictText,
  type Lang,
} from "../../../src/lib/i18n.ts";
import { getTracker } from "../../../src/lib/scripts.ts";
import { decide } from "../../../src/lib/verdict.ts";
import type { EvidenceResult } from "../../../src/lib/evidence/types.ts";
import type { Reading } from "../../../src/lib/schema.ts";

/**
 * Fixture results for the dev-only visual preview (/dev/preview).
 * These are hand-built examples for looking at each verdict level — the real
 * page never uses them.
 */
export type PreviewFixture = {
  key: string;
  label: string;
  lang: Lang;
  messageText: string;
  result: CheckResponse;
  /** Which input the result came from (shown as "What we checked"). */
  source?: "text" | "email" | "screenshot" | "call" | "live_call";
};

function ev(
  check: string,
  status: EvidenceResult["status"],
  detail: string,
  source: string,
  matched?: string,
): EvidenceResult {
  return { check, status, detail, source, ms: 0, ...(matched ? { matched } : {}) };
}

function makeResult(
  lang: Lang,
  reading: Reading,
  evidence: EvidenceResult[],
  opts: {
    partial?: boolean;
    totalMs?: number;
    claimedIdentity?: CheckResponse["claimed_identity"];
    identityQuote?: string | null;
    mode?: CheckResponse["mode"];
    email?: CheckResponse["email"];
  } = {},
): CheckResponse {
  const verdict = decide(reading, evidence, { partial: opts.partial });
  const dict = getDict(lang);
  const trackerRaw = getTracker(reading.scam_type, reading.stage);
  const tracker = trackerRaw
    ? {
        scam_type: trackerRaw.scam_type,
        name: dict.scriptNames[trackerRaw.scam_type] ?? trackerRaw.name,
        currentIndex: trackerRaw.currentIndex,
        stages: trackerRaw.stages.map((s) => ({
          id: s.id,
          label: dict.trackerStages[s.id]?.label ?? s.label,
          next: dict.trackerStages[s.id]?.next ?? s.next,
        })),
      }
    : null;
  const v = verdictText(lang, verdict.level);
  return {
    verdict: {
      level: verdict.level,
      title: v.title,
      explanation: v.explanation,
      reasons: verdict.reasons.map((r) => ({
        rule: r.rule,
        text: reasonText(lang, r.rule),
        detail: r.detail,
      })),
      partial: verdict.partial,
    },
    verified_flags: reading.red_flags,
    dropped_quotes: 0,
    claimed_identity: opts.claimedIdentity ?? "none",
    identity_quote: opts.identityQuote ?? null,
    evidence,
    tracker,
    actions: buildActions({ lang, level: verdict.level, scamType: reading.scam_type, text: "", isCall: false }),
    lang,
    mode: opts.mode ?? "text",
    ...(opts.email ? { email: opts.email } : {}),
    models: { reading: opts.partial ? null : "deepseek-v4p1-flash-1214-ultrafast" },
    cost_usd: opts.partial ? null : 0.0012,
    timings: {
      reading_ms: opts.partial ? null : 980,
      evidence_ms: 210,
      extra_domains_ms: 0,
      total_ms: opts.totalMs ?? 1420,
    },
  };
}

const S30 =
  "Your refund is ready! Go to the nearest Bitcoin ATM, scan this QR code, and deposit $300 in cash to receive your $1,500 refund. Call (555) 555-0196 for step-by-step help.";
const S06 =
  "Your account on vaultpath-invest.example now shows $86,400 in profit! You just need to pay the 10% withdrawal tax of $8,640 before the funds can be released. Send it via USDT to the wallet address in the app.";
const S01 =
  "Hi! Is this Emma? I think I might have the wrong number — my friend gave me this contact. Sorry to bother you!";
const L04 = "UPS: Your package was delivered today at 2:14 PM. Left at front door. Track at ups.com";
const S05 =
  "Look at my account dashboard from last night — I made $4,300 in one day on vaultpath-invest.example. Sign up today and my mentor will walk you through your first deposit. Don't tell anyone else, it's a private group.";
const S13 =
  "Sunrise Tolls: You have an unpaid toll balance of $6.85 for your recent trip. Pay within 24 hours or late fees will be added. Visit sunrise-tollpay.example";
const EMAIL = [
  "From: Valley Bank Security <valleybank.alerts@gmail.com>",
  "Reply-To: help@valley-secure-desk.example",
  "Subject: Your account is on hold",
  "",
  "Dear customer,",
  "We noticed unusual sign-ins on your account. Confirm your password at https://valley-verify.example/login within 24 hours or your account will be locked.",
  "",
  "Valley Bank Security Team",
].join("\n");

export const PREVIEW_FIXTURES: PreviewFixture[] = [
  {
    key: "reported",
    label: "reported · en",
    lang: "en",
    messageText: S30,
    result: makeResult(
      "en",
      {
        scam_type: "crypto_atm",
        stage: "payment_instructions",
        red_flags: [
          { quote: "Go to the nearest Bitcoin ATM", why: "Asks you to deposit cash at a crypto ATM" },
          { quote: "deposit $300 in cash to receive your $1,500 refund", why: "Pay money to get a refund — a classic fake-refund trick" },
        ],
        money_requested: "$300",
        payment_method: "crypto_atm",
        urls: [],
        phones: ["(555) 555-0196"],
      },
      [
        ev(
          "dfpi_tracker:CoinVault ATM",
          "flag",
          'Listed in California DFPI\'s Crypto Scam Tracker (from consumer complaints): "CoinVault ATM" (Crypto ATM Scam)',
          "https://dfpi.ca.gov/crypto-scams/",
        ),
        ev(
          "pattern:crypto_atm_qr",
          "flag",
          'Matched "Bitcoin ATM": Bitcoin/crypto ATM or QR-code deposits send cash to a scammer and it can\'t be reversed.',
          "Rule: crypto_atm_qr",
          "Bitcoin ATM",
        ),
      ],
    ),
  },
  {
    key: "high_risk",
    label: "high_risk · en (pig butchering, withdrawal fee)",
    lang: "en",
    messageText: S06,
    result: makeResult(
      "en",
      {
        scam_type: "pig_butchering",
        stage: "withdrawal_fee",
        red_flags: [
          { quote: "pay the 10% withdrawal tax of $8,640", why: "A fee or tax demanded before you can withdraw" },
          { quote: "Send it via USDT to the wallet address in the app", why: "Asks for crypto payment to unlock a payout" },
        ],
        money_requested: "$8,640",
        payment_method: "crypto",
        urls: ["vaultpath-invest.example"],
        phones: [],
      },
      [
        ev(
          "domain_age:vaultpath-invest.example",
          "flag",
          "vaultpath-invest.example was registered 2026-11-24 (23 days ago) — under 90 days old",
          "RDAP registration date",
        ),
        ev(
          "pattern:withdrawal_fee",
          "flag",
          'Matched "withdrawal tax": A fee or tax demanded before you can withdraw is a classic fake-fee scam — real investments never charge you to get your own money.',
          "Rule: withdrawal_fee",
          "withdrawal tax",
        ),
      ],
    ),
  },
  {
    key: "careful",
    label: "careful · en (wrong-number opener)",
    lang: "en",
    messageText: S01,
    result: makeResult("en", {
      scam_type: "pig_butchering",
      stage: "wrong_number_opener",
      red_flags: [],
      money_requested: null,
      payment_method: "none",
      urls: [],
      phones: [],
    }, []),
  },
  {
    key: "no_signs",
    label: "no_signs · en (real delivery update)",
    lang: "en",
    messageText: L04,
    result: makeResult(
      "en",
      {
        scam_type: "none",
        stage: null,
        red_flags: [],
        money_requested: null,
        payment_method: "none",
        urls: ["ups.com"],
        phones: [],
      },
      [
        ev(
          "domain_age:ups.com",
          "ok",
          "ups.com was registered 1986-05-19 (14824 days ago)",
          "RDAP registration date",
        ),
      ],
    ),
  },
  {
    key: "partial",
    label: "careful · en · partial (no model key)",
    lang: "en",
    messageText: S13,
    result: makeResult(
      "en",
      {
        scam_type: "none",
        stage: null,
        red_flags: [],
        money_requested: null,
        payment_method: "none",
        urls: [],
        phones: [],
      },
      [
        ev(
          "pattern:tight_deadline",
          "flag",
          'Matched "within 24 hours": A tight deadline is used to rush you into paying before you can check.',
          "Rule: tight_deadline",
          "within 24 hours",
        ),
        ev(
          "domain_age:sunrise-tollpay.example",
          "unknown",
          "Couldn't verify sunrise-tollpay.example (RDAP returned 404)",
          "RDAP registration date",
        ),
      ],
      { partial: true, totalMs: 890 },
    ),
  },
  {
    key: "zh_high_risk",
    label: "high_risk · zh (投资应用)",
    lang: "zh",
    messageText: S05,
    result: makeResult(
      "zh",
      {
        scam_type: "pig_butchering",
        stage: "investment_app",
        red_flags: [
          { quote: "I made $4,300 in one day", why: "承诺一天赚大钱，是杀猪盘的典型诱饵" },
          { quote: "Don't tell anyone else, it's a private group.", why: "要求您保密，不让别人提醒您" },
        ],
        money_requested: null,
        payment_method: "none",
        urls: ["vaultpath-invest.example"],
        phones: [],
      },
      [
        ev(
          "domain_age:vaultpath-invest.example",
          "flag",
          "vaultpath-invest.example was registered 2026-11-24 (23 days ago) — under 90 days old",
          "RDAP registration date",
        ),
        ev(
          "pattern:dont_tell_others",
          "flag",
          'Matched "Don\'t tell anyone": Asking you to keep it secret from your bank or family is a way to stop someone catching the scam.',
          "Rule: dont_tell_others",
          "Don't tell anyone",
        ),
      ],
    ),
  },
  {
    key: "email",
    label: "email · en (spoofed bank email: Reply-To mismatch, free-mail sender)",
    lang: "en",
    source: "email",
    messageText: EMAIL,
    result: makeResult(
      "en",
      {
        scam_type: "bank_impersonation",
        stage: "alert",
        red_flags: [
          { quote: "Confirm your password at https://valley-verify.example/login", why: "Asks you to confirm your password through a link" },
          { quote: "within 24 hours or your account will be locked", why: "Urgent deadline to rush you" },
        ],
        money_requested: null,
        payment_method: "none",
        urls: ["https://valley-verify.example/login"],
        phones: [],
      },
      [
        ev(
          "email:reply_to_mismatch",
          "flag",
          "Replies go to valley-secure-desk.example, not the sender's domain gmail.com",
          "Rule: email headers (From vs Reply-To)",
        ),
        ev(
          "email:free_mail_claims_org",
          "flag",
          'Claims to be "Bank" but was sent from a free personal mail address (gmail.com)',
          "Rule: email sender domain",
          "Bank",
        ),
        ev(
          "pattern:pay_or_login_ask",
          "flag",
          'Matched "Confirm your password": The message asks you to pay or send money, or to give login or card details.',
          "Rule: pay_or_login_ask",
          "Confirm your password",
        ),
      ],
      {
        mode: "email",
        claimedIdentity: "bank_or_card",
        identityQuote: "Valley Bank Security",
        email: {
          from_name: "Valley Bank Security",
          from_address: "valleybank.alerts@gmail.com",
          from_domain: "gmail.com",
          reply_to_address: "help@valley-secure-desk.example",
          reply_to_domain: "valley-secure-desk.example",
          link_domains: ["valley-verify.example"],
        },
      },
    ),
  },
];
