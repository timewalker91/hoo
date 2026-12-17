import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_VISION_MODEL,
  detectImageKind,
  transcribeImage,
} from "../src/lib/vision.ts";
import { runCheck } from "../src/lib/check-flow.ts";
import type { ChatClient, ChatRequestBody } from "../src/lib/read.ts";
import type { Reading } from "../src/lib/schema.ts";
import { resetRdapBootstrapCache, type FetchLike } from "../src/lib/evidence/domain.ts";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
const PNG_B64 = Buffer.from(PNG_BYTES).toString("base64");

const READING: Reading = {
  scam_type: "gift_card",
  stage: "payment_request",
  red_flags: [{ quote: "buy $500 in Apple gift cards", why: "Asks for gift cards" }],
  money_requested: "$500",
  payment_method: "gift_card",
  urls: [],
  phones: [],
};

const TRANSCRIBED =
  "Hi Grandma, it's me. Can you buy $500 in Apple gift cards and send me the codes?";

const registryFetch: FetchLike = vi.fn(async (url: string) =>
  url === "https://data.iana.org/rdap/dns.json"
    ? new Response(JSON.stringify({ services: [] }), { status: 200 })
    : new Response("{}", { status: 404 }),
);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetRdapBootstrapCache();
});

describe("detectImageKind", () => {
  it("detects PNG and JPEG magic bytes", () => {
    expect(detectImageKind(PNG_BYTES)).toBe("png");
    expect(detectImageKind(JPEG_BYTES)).toBe("jpeg");
  });

  it("rejects anything else", () => {
    expect(detectImageKind(new Uint8Array([1, 2, 3, 4, 5]))).toBeNull();
    expect(detectImageKind(new TextEncoder().encode("GIF89a..."))).toBeNull();
  });
});

describe("transcribeImage (fake client)", () => {
  it("sends the image to the vision model and returns the text", async () => {
    const calls: ChatRequestBody[] = [];
    const client: ChatClient = async (body) => {
      calls.push(body);
      return { ok: true, content: `  ${TRANSCRIBED}\n` };
    };
    const res = await transcribeImage(`data:image/png;base64,${PNG_B64}`, { client });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.text).toBe(TRANSCRIBED);
    expect(calls[0].model).toBe(DEFAULT_VISION_MODEL);
    const user = calls[0].messages.find((m) => m.role === "user")!;
    expect(Array.isArray(user.content)).toBe(true);
    const parts = user.content as { type: string; image_url?: { url: string } }[];
    expect(parts.some((p) => p.type === "image_url" && p.image_url?.url.startsWith("data:image/png;base64,"))).toBe(true);
    // Transcription only: the system prompt must not ask for a verdict.
    const system = calls[0].messages.find((m) => m.role === "system")!;
    expect(String(system.content).toLowerCase()).toContain("no judgment");
  });

  it("uses FIREWORKS_VISION_MODEL when set", async () => {
    vi.stubEnv("FIREWORKS_VISION_MODEL", "accounts/fireworks/models/kimi-k2p5");
    const calls: ChatRequestBody[] = [];
    const client: ChatClient = async (body) => {
      calls.push(body);
      return { ok: true, content: "hello" };
    };
    await transcribeImage("data:image/png;base64,AA==", { client });
    expect(calls[0].model).toBe("accounts/fireworks/models/kimi-k2p5");
  });

  it("returns a missing_key error without a key or client", async () => {
    vi.stubEnv("FIREWORKS_API_KEY", "");
    const res = await transcribeImage("data:image/png;base64,AA==");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.kind).toBe("missing_key");
  });

  it("errors on empty transcription", async () => {
    const client: ChatClient = async () => ({ ok: true, content: "   " });
    const res = await transcribeImage("data:image/png;base64,AA==", { client });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.kind).toBe("empty");
  });
});

describe("runCheck with a screenshot", () => {
  const textClient: ChatClient = async () => ({ ok: true, content: JSON.stringify(READING) });
  const visionClient: ChatClient = async () => ({ ok: true, content: TRANSCRIBED });

  it("transcribes the image, then runs the normal flow on the text", async () => {
    const outcome = await runCheck(
      { image: `data:image/png;base64,${PNG_B64}`, lang: "en" },
      { client: textClient, visionClient, fetch: registryFetch, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    expect(outcome.body.transcribed_text).toBe(TRANSCRIBED);
    expect(outcome.body.verdict.level).toBe("high_risk");
    expect(outcome.body.verified_flags).toHaveLength(1);
    expect(outcome.body.timings.vision_ms).toBeGreaterThanOrEqual(0);
  });

  it("accepts raw base64 without a data: prefix", async () => {
    const outcome = await runCheck(
      { image: PNG_B64 },
      { client: textClient, visionClient, fetch: registryFetch, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(200);
  });

  it("rejects a non-PNG/JPEG image with 400", async () => {
    const gif = Buffer.from("GIF89a-not-allowed").toString("base64");
    const outcome = await runCheck(
      { image: gif },
      { client: textClient, visionClient, fetch: registryFetch, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(400);
  });

  it("rejects an image over 5 MB with 413", async () => {
    const big = Buffer.concat([Buffer.from(PNG_BYTES), Buffer.alloc(5 * 1024 * 1024)]).toString("base64");
    const outcome = await runCheck(
      { image: big },
      { client: textClient, visionClient, fetch: registryFetch, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(413);
  });

  it("returns 503 with the clear message when no key is configured for vision", async () => {
    vi.stubEnv("FIREWORKS_API_KEY", "");
    const outcome = await runCheck(
      { image: PNG_B64 },
      { client: textClient, fetch: registryFetch, dfpiSnapshot: [] },
    );
    expect(outcome.status).toBe(503);
    if (outcome.status === 503) expect(outcome.body.error).toContain(".env.local");
  });

  it("rejects an empty request (no text, no image) with 400", async () => {
    const outcome = await runCheck({}, { client: textClient, fetch: registryFetch });
    expect(outcome.status).toBe(400);
  });
});
