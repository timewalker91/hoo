import { detectPatterns } from "./evidence/patterns.ts";
import { HIGH_RISK_PATTERNS, SOFT_PATTERNS } from "./verdict.ts";
import { getDict, type Lang } from "./i18n.ts";
import { SPEECH_LANGS, getSpeechRecognitionCtor, type SpeechRecognitionCtor, type SpeechRecognitionLike } from "./speech.ts";

/**
 * "Listen to a call": the call is on speaker, this page runs on a second
 * device and writes down what it hears with the browser's speech recognition.
 * No audio is saved or uploaded; the transcript lives in page memory only.
 * Live warnings come from code (the existing pattern checks, with their
 * negation guard), never from a model call per chunk.
 */

export type LiveWarningRule =
  | (typeof HIGH_RISK_PATTERNS)[number]
  | (typeof SOFT_PATTERNS)[number];

export type LiveWarning = {
  rule: LiveWarningRule;
  /** "stop" = high-risk pattern (red banner); "caution" = soft pattern (amber note). */
  level: "stop" | "caution";
  /** The exact words that matched, as heard. */
  matched: string;
};

const HIGH = HIGH_RISK_PATTERNS as readonly string[];
const SOFT = SOFT_PATTERNS as readonly string[];

/** Listen mode is offered only when the browser has speech recognition. */
export function listenModeAvailable(win: unknown): boolean {
  return getSpeechRecognitionCtor(win) !== null;
}

/**
 * Scan the whole final transcript so far (patterns can span two chunks) and
 * return warnings for rules that haven't fired yet. `alreadyWarned` is updated.
 */
export function scanTranscript(finalText: string, alreadyWarned: Set<string>): LiveWarning[] {
  const out: LiveWarning[] = [];
  for (const hit of detectPatterns(finalText)) {
    const rule = hit.check.slice("pattern:".length);
    const level = HIGH.includes(rule) ? "stop" : SOFT.includes(rule) ? "caution" : null;
    if (!level || alreadyWarned.has(rule)) continue;
    alreadyWarned.add(rule);
    out.push({ rule: rule as LiveWarningRule, level, matched: hit.matched ?? "" });
  }
  // Stop warnings first.
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "stop" ? -1 : 1));
}

/** Character ranges of every warning's matched words in the transcript (for highlighting). */
export function warningRanges(text: string, warnings: LiveWarning[]): { start: number; end: number; level: LiveWarning["level"] }[] {
  const ranges: { start: number; end: number; level: LiveWarning["level"] }[] = [];
  const lower = text.toLowerCase();
  for (const w of warnings) {
    const needle = w.matched.toLowerCase();
    if (!needle) continue;
    let from = 0;
    while (true) {
      const i = lower.indexOf(needle, from);
      if (i < 0) break;
      ranges.push({ start: i, end: i + needle.length, level: w.level });
      from = i + needle.length;
    }
  }
  ranges.sort((a, b) => a.start - b.start);
  // Drop overlaps (keep the earlier range).
  const merged: typeof ranges = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.start < last.end) continue;
    merged.push(r);
  }
  return merged;
}

export type ListenerHandlers = {
  onFinalChunk: (text: string) => void;
  onInterim: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  /** A blocking error (microphone not allowed, etc.): listening has stopped. */
  onFatalError?: (error: string) => void;
};

export type Listener = { start: () => void; stop: () => void; isActive: () => boolean };

const FATAL_ERRORS = new Set(["not-allowed", "service-not-allowed", "audio-capture"]);
/** Give up restarting if the browser ends the session this many times in a row within 1 s. */
const MAX_QUICK_RESTARTS = 5;

/**
 * Continuous listener. Chrome ends a session after silence; while the mode is
 * active we start a new one on "end". stop() ends it for good.
 */
export function createListener(
  ctor: SpeechRecognitionCtor,
  lang: Lang,
  handlers: ListenerHandlers,
  now: () => number = Date.now,
): Listener {
  let active = false;
  let rec: SpeechRecognitionLike | null = null;
  let quickRestarts = 0;
  let startedAt = 0;

  function open() {
    rec = new ctor();
    rec.lang = SPEECH_LANGS[lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = (r[0]?.transcript ?? "").trim();
        if (r.isFinal) {
          if (t) handlers.onFinalChunk(t);
        } else interim += (interim ? " " : "") + t;
      }
      handlers.onInterim(interim);
    };
    rec.onerror = (e) => {
      const err = e?.error ?? "unknown";
      if (FATAL_ERRORS.has(err)) {
        active = false;
        handlers.onFatalError?.(err);
      }
    };
    rec.onend = () => {
      rec = null;
      handlers.onInterim("");
      if (!active) {
        handlers.onListeningChange?.(false);
        return;
      }
      quickRestarts = now() - startedAt < 1000 ? quickRestarts + 1 : 0;
      if (quickRestarts >= MAX_QUICK_RESTARTS) {
        active = false;
        handlers.onListeningChange?.(false);
        handlers.onFatalError?.("restart_loop");
        return;
      }
      open();
    };
    startedAt = now();
    try {
      rec.start();
    } catch {
      active = false;
      rec = null;
      handlers.onListeningChange?.(false);
      handlers.onFatalError?.("start_failed");
    }
  }

  return {
    start() {
      if (active) return;
      active = true;
      quickRestarts = 0;
      handlers.onListeningChange?.(true);
      open();
    },
    stop() {
      active = false;
      if (rec) {
        try {
          rec.stop();
        } catch {
          // already ended
        }
      } else {
        handlers.onListeningChange?.(false);
      }
    },
    isActive: () => active,
  };
}

/** Longest transcript accepted by /api/check and /api/listen. */
export const LIVE_TRANSCRIPT_MAX = 20000;

/** Label put in front of a live transcript before it is read or checked. */
export function labelLiveTranscript(lang: Lang, transcript: string): string {
  return `${getDict(lang).ui.recapLiveHeader}\n${transcript}`;
}
