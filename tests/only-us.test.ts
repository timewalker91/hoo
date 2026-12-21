import { describe, expect, it, vi } from "vitest";
import { CLAIMED_IDENTITIES, ReadingSchema } from "../src/lib/schema.ts";
import { verifyShortQuote } from "../src/lib/quotes.ts";
import { readMessage, type ChatClient, type ChatRequestBody } from "../src/lib/read.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";
import {
  applyListenReading,
  applyOnlyUsAnswer,
  INITIAL_ONLY_US_STATE,
  onlyUsFailedFlag,
  shouldAskOnlyUs,
} from "../src/lib/only-us.ts";
import { readLiveTranscript } from "../src/lib/listen-read.ts";

const BASE_READING = {
  scam_type: "bank_impersonation",
  stage: "code",
  red_flags: [{ quote: "read me the code", why: "Code request" }],
  money_requested: null,
  payment_method: "none",
  urls: [],
  phones: [],
};

describe("10a: claimed_identity in the reading schema", () => {
  it("accepts the five identities and rejects anything else", () => {
    expect(CLAIMED_IDENTITIES).toEqual([
      "family_or_friend",
      "bank_or_card",
      "government_or_police",
      "company_or_tech",
      "none",
    ]);
    for (const id of CLAIMED_IDENTITIES) {
      const r = ReadingSchema.safeParse({ ...BASE_READING, claimed_identity: id, identity_quote: "x" });
      expect(r.success, id).toBe(true);
    }
    expect(ReadingSchema.safeParse({ ...BASE_READING, claimed_identity: "romance_scammer" }).success).toBe(false);
  });

  it("parses older readings that omit the new fields (they stay undefined / false)", () => {
    const r = ReadingSchema.parse({ ...BASE_READING });
    expect(r.claimed_identity).toBeUndefined();
    expect(r.dodged_question).toBeUndefined();
  });

  it("the JSON schema sent to the model requires the new fields", async () => {
    let body: ChatRequestBody | null = null;
    const client: ChatClient = async (b) => {
      body = b;
      return { ok: true, content: JSON.stringify({ ...BASE_READING, claimed_identity: "none", identity_quote: null, dodged_question: false, dodge_quote: null }) };
    };
    await readMessage("hello", { client, apiKey: "k" });
    const rf = body!.response_format as { json_schema: { schema: { properties: Record<string, unknown>; required: string[] } } };
    const props = rf.json_schema.schema.properties;
    expect(props.claimed_identity).toEqual({
      type: "string",
      enum: ["family_or_friend", "bank_or_card", "government_or_police", "company_or_tech", "none"],
    });
    expect(props.identity_quote).toBeDefined();
    expect(props.dodged_question).toEqual({ type: "boolean" });
    expect(props.dodge_quote).toBeDefined();
    for (const k of ["claimed_identity", "identity_quote", "dodged_question", "dodge_quote"]) {
      expect(rf.json_schema.schema.required).toContain(k);
    }
  });

  it("the system prompt explains claimed_identity and the dodged-question rule", async () => {
    const calls: ChatRequestBody[] = [];
    const client: ChatClient = async (b) => {
      calls.push(b);
      return { ok: true, content: JSON.stringify({ ...BASE_READING }) };
    };
    await readMessage("hello", { client, apiKey: "k" });
    const sys = String(calls[0].messages[0].content);
    expect(sys).toContain("claimed_identity");
    expect(sys).toContain("family_or_friend");
    expect(sys).toContain("bank_or_card");
    expect(sys).toContain("government_or_police");
    expect(sys).toContain("company_or_tech");
    expect(sys).toContain("dodged_question");
    expect(sys).not.toContain("Question asked:");
  });

  it("askedOnlyUs adds the question-asked note to the system prompt", async () => {
    const calls: ChatRequestBody[] = [];
    const client: ChatClient = async (b) => {
      calls.push(b);
      return { ok: true, content: JSON.stringify({ ...BASE_READING }) };
    };
    await readMessage("hello", { client, apiKey: "k", askedOnlyUs: true });
    expect(String(calls[0].messages[0].content)).toContain("Question asked:");
  });
});

describe("10a: the identity quote must be word for word in the message", () => {
  it("verifyShortQuote accepts a real short claim and rejects anything else", () => {
    expect(verifyShortQuote("This is the IRS calling about your refund", "the IRS")).toBe("the IRS");
    expect(verifyShortQuote("Your  grandson   says hi", "your grandson")).toBe("your grandson");
    expect(verifyShortQuote("This is the IRS calling", "the FBI")).toBeNull();
    expect(verifyShortQuote("This is the IRS calling", "IR")).toBeNull(); // too short to mean anything
    expect(verifyShortQuote("This is the IRS calling", null)).toBeNull();
    expect(verifyShortQuote("This is the IRS calling", undefined)).toBeNull();
  });

  const fetchFn: FetchLike = async () => new Response(JSON.stringify({ services: [] }), { status: 200 });
  const fake = (reading: Record<string, unknown>): ChatClient => async () => ({
    ok: true,
    content: JSON.stringify({ ...BASE_READING, ...reading }),
  });

  it("keeps the identity when the quote is really in the message", async () => {
    resetRdapBootstrapCache();
    const out = await runCheck(
      { text: "Hi Grandma, it's me. I lost my phone, please read me the code." },
      { client: fake({ claimed_identity: "family_or_friend", identity_quote: "it's me" }), fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status).toBe(200);
    if (out.status !== 200) return;
    expect(out.body.claimed_identity).toBe("family_or_friend");
    expect(out.body.identity_quote).toBe("it's me");
  });

  it("drops the identity to none when the quote was invented", async () => {
    resetRdapBootstrapCache();
    const out = await runCheck(
      { text: "Hi Grandma, it's me. I lost my phone, please read me the code." },
      { client: fake({ claimed_identity: "family_or_friend", identity_quote: "this is your grandson" }), fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status === 200 && out.body.claimed_identity).toBe("none");
    expect(out.status === 200 && out.body.identity_quote).toBeNull();
  });

  it("is none when the model saw no claim", async () => {
    resetRdapBootstrapCache();
    const out = await runCheck(
      { text: "see you at six" },
      { client: fake({ claimed_identity: "none", identity_quote: null }), fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(out.status === 200 && out.body.claimed_identity).toBe("none");
  });
});

describe("10b: the card content per identity", () => {
  it("family_or_friend asks about a shared memory and lets them say their name", async () => {
    const { onlyUsCardFor } = await import("../src/lib/only-us.ts");
    const c = onlyUsCardFor("en", "family_or_friend")!;
    expect(c.title).toBe("Ask something only the real one would know");
    expect(c.kind).toBe("family");
    expect(c.body).toContain("only the two of you know");
    expect(c.body).toContain("Don't say their name first");
    expect(c.yesLabel).toBe("They answered");
    expect(c.noLabel).toBe("They couldn't, or changed the subject");
    expect(c.small).toBe("AI can copy a voice. It can't copy what only you two know.");
  });

  it("bank, government and company all use the real-number call-back advice", async () => {
    const { onlyUsCardFor } = await import("../src/lib/only-us.ts");
    for (const id of ["bank_or_card", "government_or_police", "company_or_tech"] as const) {
      const c = onlyUsCardFor("en", id)!;
      expect(c.kind, id).toBe("official");
      expect(c.title, id).toBe("Check through their official website or number");
      expect(c.body).toContain("I'll call you back at the number on my card");
      expect(c.body).toContain("A real bank, agency or company says yes");
      expect(c.yesLabel).toBe("They agreed");
      expect(c.noLabel).toBe("They pushed back");
      expect(c.small).toBe("Scammers can copy a name or a number. Use the official number or website.");
    }
    expect(onlyUsCardFor("en", "none")).toBeNull();
  });

  it("has every string in zh and es too", async () => {
    const { onlyUsCardFor } = await import("../src/lib/only-us.ts");
    expect(onlyUsCardFor("zh", "family_or_friend")!.title).toBe("问一件只有你们知道、骗子不知道的事");
    expect(onlyUsCardFor("zh", "bank_or_card")!.noLabel).toBe("对方推脱了");
    expect(onlyUsCardFor("zh", "bank_or_card")!.title).toBe("通过官网或官方电话核实");
    expect(onlyUsCardFor("zh", "bank_or_card")!.small).toBe("骗子能冒用名字和号码，请用官方电话或官网。");
    expect(onlyUsCardFor("zh", "family_or_friend")!.small).toBe("AI 可以模仿声音，但模仿不了只有你们俩知道的事。");
    expect(onlyUsCardFor("es", "family_or_friend")!.title).toBe("Pregunte algo que solo la persona real sabría");
    expect(onlyUsCardFor("es", "government_or_police")!.title).toBe("Verifica en su web o número oficial");
    expect(onlyUsCardFor("es", "government_or_police")!.small).toBe(
      "Los estafadores pueden copiar un nombre o un número. Usa el número o la web oficial.",
    );
    expect(onlyUsCardFor("es", "government_or_police")!.yesLabel).toBe("Aceptó");
  });
});

describe("10b: the person's answer — only 'no' raises the alarm", () => {
  it("maps answers to the alarm and the calm note", async () => {
    const { onlyUsOutcome } = await import("../src/lib/only-us.ts");
    expect(onlyUsOutcome("no")).toEqual({ alarm: true, bannerKey: "onlyUsFailedBanner" });
    expect(onlyUsOutcome("yes")).toEqual({ alarm: false, bannerKey: "onlyUsGoodNote" });
  });

  it("decide(): failed only-us check is high risk with reason failed_only_us_check", async () => {
    const { decide } = await import("../src/lib/verdict.ts");
    const v = decide(
      { scam_type: "none", stage: null, red_flags: [] },
      [{ check: "only_us_check:failed", status: "flag", detail: "asked, dodged", source: "your check", ms: 0 }],
    );
    expect(v.level).toBe("high_risk");
    expect(v.reasons[0].rule).toBe("failed_only_us_check");
  });

  it("runCheck: only_us_failed in a call transcript adds the reason; text mode ignores it", async () => {
    const { runCheck } = await import("../src/lib/check-flow.ts");
    const fetchFn: FetchLike = async () => new Response(JSON.stringify({ services: [] }), { status: 200 });
    const client: ChatClient = async () => ({
      ok: true,
      content: JSON.stringify({ ...BASE_READING, scam_type: "none", red_flags: [] }),
    });
    resetRdapBootstrapCache();
    const call = await runCheck(
      { mode: "call_transcript", transcript: "I asked what we ate last time and they hung up", only_us_failed: true },
      { client, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(call.status).toBe(200);
    if (call.status === 200) {
      expect(call.body.verdict.level).toBe("high_risk");
      expect(call.body.verdict.reasons.map((r) => r.rule)).toContain("failed_only_us_check");
      expect(call.body.verdict.reasons[0].text).toBe(
        "You asked something only the real one would know, and they couldn't answer or pushed back.",
      );
    }
    const text = await runCheck(
      { text: "hello there", only_us_failed: true },
      { client, fetch: fetchFn, dfpiSnapshot: [] },
    );
    expect(text.status === 200 && text.body.verdict.level).toBe("no_signs");
  });
});

describe("10c: Listen mode card — once per call, AI dodge is amber only", () => {
  it("the card appears once, on the first reading that names an identity", () => {
    let st = INITIAL_ONLY_US_STATE;
    expect(shouldAskOnlyUs(st)).toBe(false);
    st = applyListenReading(st, { claimed_identity: "none", dodged_question: false, dodge_quote: null });
    expect(st.shown).toBe(false);
    st = applyListenReading(st, { claimed_identity: "family_or_friend", dodged_question: false, dodge_quote: null });
    expect(st.shown).toBe(true);
    expect(st.identity).toBe("family_or_friend");
    expect(shouldAskOnlyUs(st)).toBe(true);
    // A later reading with a different identity does not swap the card out.
    st = applyListenReading(st, { claimed_identity: "bank_or_card", dodged_question: false, dodge_quote: null });
    expect(st.identity).toBe("family_or_friend");
  });

  it("keeps the verified identity quote for the card's 'They said:' line (null when none)", () => {
    const withQ = applyListenReading(INITIAL_ONLY_US_STATE, {
      claimed_identity: "family_or_friend",
      identity_quote: "it's me",
      dodged_question: false,
      dodge_quote: null,
    });
    expect(withQ.identityQuote).toBe("it's me");
    const noQ = applyListenReading(INITIAL_ONLY_US_STATE, {
      claimed_identity: "bank_or_card",
      dodged_question: false,
      dodge_quote: null,
    });
    expect(noQ.identityQuote).toBeNull();
  });

  it("a dodged question from the model is an amber prompt only: the person still has to tap", () => {
    let st = applyListenReading(INITIAL_ONLY_US_STATE, {
      claimed_identity: "family_or_friend",
      dodged_question: false,
      dodge_quote: null,
    });
    st = applyListenReading(st, {
      claimed_identity: "family_or_friend",
      dodged_question: true,
      dodge_quote: "anyway let's talk about the money",
    });
    expect(st.dodged).toBe(true);
    expect(st.dodgeQuote).toBe("anyway let's talk about the money");
    // The AI never answers for the person: no alarm until they tap.
    expect(st.answer).toBeNull();
    expect(onlyUsFailedFlag(st)).toBe(false);
  });

  it("'couldn't answer / pushed back' raises the alarm and is recorded; 'answered' is calm", () => {
    const shown = applyListenReading(INITIAL_ONLY_US_STATE, {
      claimed_identity: "bank_or_card",
      dodged_question: false,
      dodge_quote: null,
    });
    const yes = applyOnlyUsAnswer(shown, "yes");
    expect(yes.answer).toBe("yes");
    expect(onlyUsFailedFlag(yes)).toBe(false);
    expect(shouldAskOnlyUs(yes)).toBe(false);
    const no = applyOnlyUsAnswer(shown, "no");
    expect(no.answer).toBe("no");
    expect(onlyUsFailedFlag(no)).toBe(true);
    expect(no.dodged).toBe(false);
  });

  it("a dodge after the person already said they answered changes nothing", () => {
    let st = applyListenReading(INITIAL_ONLY_US_STATE, {
      claimed_identity: "family_or_friend",
      dodged_question: false,
      dodge_quote: null,
    });
    st = applyOnlyUsAnswer(st, "yes");
    st = applyListenReading(st, { claimed_identity: "family_or_friend", dodged_question: true, dodge_quote: "x" });
    expect(st.dodged).toBe(false);
    expect(st.answer).toBe("yes");
  });
});

describe("10c: /api/listen returns claimed_identity and dodged_question (verified)", () => {
  const modelReturning = (over: Record<string, unknown>): ChatClient => async () => ({
    ok: true,
    content: JSON.stringify({
      scam_type: "bank_impersonation",
      stage: "code",
      red_flags: [],
      money_requested: null,
      payment_method: "none",
      urls: [],
      phones: [],
      claimed_identity: "family_or_friend",
      identity_quote: "it's me",
      dodged_question: false,
      dodge_quote: null,
      ...over,
    }),
    model: "deepseek-v4p1-flash-1214-ultrafast",
  });

  it("returns the identity only with a verified quote", async () => {
    const ok = await readLiveTranscript("Hi Grandma, it's me, I need help", "en", {
      client: modelReturning({}),
    });
    expect(ok.status === 200 && ok.body.claimed_identity).toBe("family_or_friend");
    expect(ok.status === 200 && ok.body.identity_quote).toBe("it's me");
    const fake = await readLiveTranscript("Hi Grandma, it's me, I need help", "en", {
      client: modelReturning({ identity_quote: "this is your grandson" }),
    });
    expect(fake.status === 200 && fake.body.claimed_identity).toBe("none");
  });

  it("reports dodged_question only when asked_only_us was sent and the quote is real", async () => {
    const text = "I asked what we ate last time. Anyway, send the money now.";
    const asked = await readLiveTranscript(text, "en", {
      client: modelReturning({ dodged_question: true, dodge_quote: "Anyway, send the money now" }),
      askedOnlyUs: true,
    });
    expect(asked.status === 200 && asked.body.dodged_question).toBe(true);
    expect(asked.status === 200 && asked.body.dodge_quote).toBe("Anyway, send the money now");
    const notAsked = await readLiveTranscript(text, "en", {
      client: modelReturning({ dodged_question: true, dodge_quote: "Anyway, send the money now" }),
    });
    expect(notAsked.status === 200 && notAsked.body.dodged_question).toBe(false);
    const invented = await readLiveTranscript(text, "en", {
      client: modelReturning({ dodged_question: true, dodge_quote: "I won't answer that" }),
      askedOnlyUs: true,
    });
    expect(invented.status === 200 && invented.body.dodged_question).toBe(false);
    expect(invented.status === 200 && invented.body.dodge_quote).toBeNull();
  });

  it("the route accepts asked_only_us (not a 400) and passes it on", async () => {
    const { POST } = await import("../app/api/listen/route.ts");
    vi.stubEnv("FIREWORKS_API_KEY", "");
    vi.stubEnv("LIVE_MODEL", "");
    const r = await POST(
      new Request("http://localhost/api/listen", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.99" },
        body: JSON.stringify({ transcript: "hello there", lang: "en", asked_only_us: true }),
      }),
    );
    // No key in the test env: it gets past validation and the limit to the model call.
    expect(r.status).toBe(503);
    vi.unstubAllEnvs();
  });
});
