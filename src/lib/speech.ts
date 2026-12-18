import type { Lang } from "./i18n.ts";

/**
 * Browser speech-to-text (Web Speech API) for the "Speak instead" button.
 * The browser turns speech into text (Chrome via Google, Safari via Apple);
 * Second Look never receives audio, only the resulting text. Nothing here
 * records, stores or uploads audio.
 */

export const SPEECH_LANGS: Record<Lang, string> = {
  en: "en-US",
  zh: "zh-CN",
  es: "es-US",
};

/** The subset of the Web Speech API we use (typed here; not in TS's DOM lib everywhere). */
export type SpeechResultList = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
export type SpeechRecognitionEventLike = { resultIndex: number; results: SpeechResultList };
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start(): void;
  stop(): void;
}
export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** Feature detection: the constructor, or null when the browser has none. */
export function getSpeechRecognitionCtor(win: unknown = globalThis): SpeechRecognitionCtor | null {
  if (!win || typeof win !== "object") return null;
  const w = win as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return typeof ctor === "function" ? (ctor as SpeechRecognitionCtor) : null;
}

/** Add dictated text to what's already in a box, with one space between. */
export function appendTranscript(existing: string, addition: string): string {
  const add = addition.trim();
  if (!add) return existing;
  if (!existing.trim()) return add;
  return /\s$/.test(existing) ? existing + add : `${existing} ${add}`;
}

export type DictationHandlers = {
  /** A finished phrase: append it to the box. */
  onFinal: (text: string) => void;
  /** The phrase being heard right now (not final yet). */
  onInterim?: (text: string) => void;
  /** Listening stopped (by the user, an error, or the browser). */
  onStop?: () => void;
  onError?: (error: string) => void;
};

export type Dictation = { start: () => void; stop: () => void; isListening: () => boolean };

/**
 * One dictation session for one box. Stops for good when the user taps stop;
 * if the browser ends the session by itself (Chrome stops after silence),
 * it reports onStop and does not restart — the person taps again to go on.
 */
export function createDictation(
  ctor: SpeechRecognitionCtor,
  lang: Lang,
  handlers: DictationHandlers,
): Dictation {
  let rec: SpeechRecognitionLike | null = null;
  let listening = false;

  function stop() {
    if (!rec) return;
    listening = false;
    try {
      rec.stop();
    } catch {
      // already stopped
    }
  }

  function start() {
    if (listening) return;
    rec = new ctor();
    rec.lang = SPEECH_LANGS[lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0]?.transcript ?? "";
        if (r.isFinal) handlers.onFinal(t);
        else interim += t;
      }
      handlers.onInterim?.(interim);
    };
    rec.onerror = (e) => {
      handlers.onError?.(e?.error ?? "unknown");
    };
    rec.onend = () => {
      listening = false;
      rec = null;
      handlers.onInterim?.("");
      handlers.onStop?.();
    };
    listening = true;
    try {
      rec.start();
    } catch {
      listening = false;
      rec = null;
      handlers.onError?.("start_failed");
      handlers.onStop?.();
    }
  }

  return { start, stop, isListening: () => listening };
}
