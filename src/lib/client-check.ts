import type { CheckResponse } from "./check-flow.ts";
import type { UiKey } from "./i18n.ts";

/**
 * Browser-side check state, kept as a pure reducer so it can be unit-tested.
 * Rule: starting a new check clears the previous result, so an old result can
 * never be shown for a new input (e.g. a failed screenshot after a text check).
 */

export type InputSource = "text" | "email" | "screenshot" | "call" | "live_call";

export type CheckState = {
  loading: boolean;
  /** i18n key of the error to show, or null. */
  error: UiKey | null;
  result: CheckResponse | null;
  /** The text the result is about (pasted text, or the screenshot's transcription). */
  checkedText: string | null;
  source: InputSource | null;
};

export const INITIAL_CHECK_STATE: CheckState = {
  loading: false,
  error: null,
  result: null,
  checkedText: null,
  source: null,
};

export type CheckAction =
  | { type: "start" }
  | { type: "success"; result: CheckResponse; checkedText: string; source: InputSource }
  | { type: "fail"; error: UiKey }
  /** Client-side validation problem before any request (keeps the current result). */
  | { type: "invalid"; error: UiKey }
  /** Back to the start (e.g. "Check another"): no result, no error. */
  | { type: "reset" };

export function checkReducer(state: CheckState, action: CheckAction): CheckState {
  switch (action.type) {
    case "start":
      return { loading: true, error: null, result: null, checkedText: null, source: null };
    case "success":
      return {
        loading: false,
        error: null,
        result: action.result,
        checkedText: action.checkedText,
        source: action.source,
      };
    case "fail":
      return { loading: false, error: action.error, result: null, checkedText: null, source: null };
    case "reset":
      return INITIAL_CHECK_STATE;
    case "invalid":
      return { ...state, error: action.error };
  }
}

/** Map a failed /api/check response to the error the person sees. */
/** iPhone camera photos are HEIC/HEIF: ask for a screenshot instead. */
export function isHeicFile(file: { type?: string; name?: string }): boolean {
  return /^image\/hei[cf]/i.test(file.type ?? "") || /\.hei[cf]$/i.test(file.name ?? "");
}

export function errorKeyFor(status: number, source: InputSource): UiKey {
  if (status === 429) return "errorRateLimited";
  if (status === 413) return source === "screenshot" ? "errorImageTooBig" : "errorTooLong";
  if (source === "screenshot") {
    if (status === 400) return "errorImageType";
    if (status === 503) return "errorScreenshotsPaused";
    return "errorVisionFailed";
  }
  if (status === 400) return "errorTooLong";
  return "errorGeneric";
}

export type CheckOutcomeForUi =
  | { type: "success"; result: CheckResponse; checkedText: string; source: InputSource }
  | { type: "fail"; error: UiKey };

type FetchFn = (input: string, init: RequestInit) => Promise<Response>;

/** POST one check and turn the response into a reducer action. */
export type CheckPayload =
  | { text: string; mode?: "text" | "email"; link?: string }
  /**
   * 11a: one free-text account of a phone call (the server adds the header).
   * 12d: Call Guard taps and a failed only-us question ride along as evidence.
   */
  | {
      text: string;
      mode: "call";
      call_guard?: ("money" | "code" | "app" | "secret" | "details")[];
      only_us_failed?: boolean;
    }
  | { image: string }
  | { mode: "call_transcript"; transcript: string; only_us_failed?: boolean }
  | { mode: "call"; call: Partial<Record<"who" | "want" | "how" | "pressure" | "number" | "other", string>> };

export async function requestCheck(
  payload: CheckPayload,
  lang: string,
  fetchFn: FetchFn = fetch,
): Promise<CheckOutcomeForUi> {
  const source: InputSource =
    "image" in payload
      ? "screenshot"
      : payload.mode === "call"
        ? "call"
        : payload.mode === "call_transcript"
          ? "live_call"
        : payload.mode === "email"
          ? "email"
          : "text";
  let res: Response;
  try {
    res = await fetchFn("/api/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, lang }),
    });
  } catch {
    return { type: "fail", error: source === "screenshot" ? "errorVisionFailed" : "errorGeneric" };
  }
  const data = (await res.json().catch(() => null)) as CheckResponse | null;
  if (!res.ok || !data) return { type: "fail", error: errorKeyFor(res.status, source) };
  const checkedText =
    source === "screenshot"
      ? (data.transcribed_text ?? "")
      : source === "call" || source === "live_call"
        ? (data.assembled_text ?? "")
        : (payload as { text: string }).text;
  return { type: "success", result: data, checkedText, source };
}
