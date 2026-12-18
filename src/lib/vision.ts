import { fireworksClient, type ChatClient, type TokenUsage } from "./read.ts";
import { MISSING_KEY_MESSAGE } from "./read.ts";

/**
 * Screenshot transcription: a Fireworks vision model reads the text out of a
 * screenshot (transcription only — no judging, no verdict). The normal check
 * flow then runs on that text.
 */

// The app runs on the Fireworks Nexus router ("auto"). Jack's Nexus key
// refuses specific ids such as accounts/fireworks/models/kimi-k3 (HTTP 403,
// checked 2026-12-18); "auto" accepts image input and picks a vision-capable
// model. Override with FIREWORKS_VISION_MODEL if needed.
export const DEFAULT_VISION_MODEL = "auto";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type ImageKind = "png" | "jpeg";

/** Sniff the image type from magic bytes. */
export function detectImageKind(bytes: Uint8Array): ImageKind | null {
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  return null;
}

export const TRANSCRIBE_PROMPT = `You transcribe the text shown in a screenshot of a text message, a chat (WhatsApp, WeChat, iMessage, Facebook Messenger, or similar) or an email. Return ONLY the text exactly as it appears, keeping the original language, punctuation, emoji, links, and phone numbers.
- Chats: keep the messages in order from top to bottom, one message per line. If a sender name or phone number is shown at the top, put it on the first line.
- Emails: include the From, Reply-To, and Subject lines if they are visible, then the body.
- Skip phone interface text such as the clock, battery, signal bars, keyboard, and buttons.
No commentary, no translation, no summary, and no judgment about whether the message is a scam. If the image has no readable text, return an empty string.`;

export type TranscribeDeps = {
  client?: ChatClient;
  apiKey?: string;
  model?: string;
};

export type TranscribeResult =
  | { ok: true; text: string; ms: number; usage?: TokenUsage; model?: string }
  | { ok: false; error: { kind: "missing_key" | "http_error" | "empty"; message: string } };

export async function transcribeImage(
  dataUrl: string,
  deps: TranscribeDeps = {},
): Promise<TranscribeResult> {
  const apiKey = deps.apiKey ?? process.env.FIREWORKS_API_KEY;
  const client = deps.client ?? (apiKey ? fireworksClient(apiKey) : null);
  if (!client) {
    return { ok: false, error: { kind: "missing_key", message: MISSING_KEY_MESSAGE } };
  }
  const model = deps.model || process.env.FIREWORKS_VISION_MODEL || DEFAULT_VISION_MODEL;
  const started = Date.now();
  const res = await client({
    model,
    messages: [
      { role: "system", content: TRANSCRIBE_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: "Transcribe the message in this screenshot." },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
    temperature: 0,
    // Generous: the router may pick a reasoning model, and its thinking counts
    // against max_tokens (a small limit stopped early with finish_reason "length").
    max_tokens: 8192,
  });
  const ms = Date.now() - started;
  if (!res.ok) {
    return {
      ok: false,
      error: {
        kind: "http_error",
        message: `Vision model error (HTTP ${res.status}): ${res.message}`,
      },
    };
  }
  const text = res.content.trim();
  if (!text) {
    return {
      ok: false,
      error: { kind: "empty", message: "No readable text was found in the screenshot" },
    };
  }
  return { ok: true, text, ms, usage: res.usage, model: res.model };
}
