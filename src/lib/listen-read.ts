import { readMessage, MISSING_KEY_MESSAGE, type ChatClient } from "./read.ts";
import { verifyQuotes } from "./quotes.ts";
import type { Lang } from "./i18n.ts";
import { labelLiveTranscript } from "./live-listen.ts";
import type { ListenAiResponse } from "./live-ai.ts";

/**
 * One live reading of a call transcript: the same model pipeline as a normal
 * check (call_transcript labelling, temperature 0, quotes verified word for
 * word), returning only the model's reading. Kept out of the route file so it
 * can be tested with a fake model client.
 */
export type ListenReadOutcome =
  | { status: 200; body: ListenAiResponse }
  | { status: 502 | 503; body: { error: string; code: string } };

export async function readLiveTranscript(
  transcript: string,
  lang: Lang,
  deps: { client?: ChatClient; apiKey?: string; model?: string } = {},
): Promise<ListenReadOutcome> {
  const started = Date.now();
  const text = labelLiveTranscript(lang, transcript);
  const result = await readMessage(text, {
    client: deps.client,
    apiKey: deps.apiKey,
    model: deps.model,
    lang,
  });
  if (!result.ok) {
    if (result.error.kind === "missing_key") {
      return { status: 503, body: { error: MISSING_KEY_MESSAGE, code: "missing_key" } };
    }
    return { status: 502, body: { error: "read_failed", code: "read_failed" } };
  }
  const { kept } = verifyQuotes(text, result.reading.red_flags);
  return {
    status: 200,
    body: {
      scam_type: result.reading.scam_type,
      stage: result.reading.stage,
      flags: kept,
      model: result.model ?? null,
      reading_ms: result.ms,
      total_ms: Date.now() - started,
    },
  };
}
