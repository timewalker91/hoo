import { describe, expect, it, vi } from "vitest";
import { CLAIMED_IDENTITIES, ReadingSchema } from "../src/lib/schema.ts";
import { verifyShortQuote } from "../src/lib/quotes.ts";
import { readMessage, type ChatClient, type ChatRequestBody } from "../src/lib/read.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";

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
