import type { Lang } from "./i18n.ts";
import { SPEECH_LANGS, type SpeechRecognitionCtor, type SpeechRecognitionLike } from "./speech.ts";
import type { AgentTurn } from "./agent.ts";

/**
 * "Talk to Second Look" — the client turn loop (12b), pure and injectable.
 *
 * After the tap the agent LISTENS SILENTLY. Each turn (a final result plus
 * ~1.2 s of silence) goes to /api/agent, and detection decides the mode:
 *  a) context "talking_to_me" → the voice conversation; only now does the
 *     agent speak (speechSynthesis), pausing recognition while it speaks so
 *     it doesn't hear itself, then listening again;
 *  b) context "live_call" → silent; switch to on-a-call mode. The agent
 *     NEVER speaks while context is live_call;
 *  c) the mic can't start, or gets interrupted while listening (fatal
 *     errors, or repeated unexpected "end" right after a restart) → the phone
 *     is probably in a call → Call Guard (tap screen);
 *  d) still unclear after ~10 s of speech → stay silent, show two chips
 *     ("I'm on a call" / "I want to talk to you").
 * When the agent says the account is complete, onComplete hands the account
 * to /api/check (code decides the verdict as always).
 */

export const END_OF_TURN_SILENCE_MS = 1200;
export const UNCLEAR_AFTER_MS = 10_000;
/** "end" this soon after (re)starting counts as an interruption. */
export const QUICK_END_MS = 1500;
export const QUICK_ENDS_FOR_INTERRUPTION = 3;

const FATAL_MIC_ERRORS = new Set(["not-allowed", "service-not-allowed", "audio-capture", "aborted"]);

export type AgentPhase =
  | "detecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "live_call"
  | "mic_fail"
  | "complete"
  | "stopped";

export type AgentApiReply = {
  context: "talking_to_me" | "live_call" | "unclear";
  say: string;
  account_complete: boolean;
  kind: "call" | "message" | "email";
  account: string;
};

export type UtteranceLike = {
  text: string;
  lang: string;
  voice?: unknown;
  rate?: number;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
export type SynthLike = {
  speak(u: UtteranceLike): void;
  cancel(): void;
  getVoices?(): { lang: string }[];
};

export type AgentLoopDeps = {
  ctor: SpeechRecognitionCtor | null;
  synth: SynthLike | null;
  makeUtterance: (text: string) => UtteranceLike;
  callAgent: (turns: AgentTurn[], lang: Lang) => Promise<AgentApiReply | null>;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (t: unknown) => void;
};

export type AgentLoopHandlers = {
  onPhase?: (phase: AgentPhase) => void;
  /** Live captions: the turns so far plus what is being heard right now. */
  onCaptions?: (turns: AgentTurn[], interim: string) => void;
  onLiveCall?: () => void;
  onMicFail?: (reason: string) => void;
  onUnclear?: () => void;
  onComplete?: (account: string, kind: AgentApiReply["kind"]) => void;
  onError?: () => void;
};

export type AgentLoop = {
  start(): void;
  stop(): void;
  /** Typed fallback ("or type here"): the person is clearly talking to me. */
  submitText(text: string): void;
  /** "Talk to me" chip: treat the conversation as talking_to_me. */
  forceTalk(): void;
  /** "I'm on a call" chip. */
  forceLiveCall(): void;
  phase(): AgentPhase;
  turns(): AgentTurn[];
};

export function createAgentLoop(lang: Lang, deps: AgentLoopDeps, handlers: AgentLoopHandlers = {}): AgentLoop {
  const now = deps.now ?? Date.now;
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));

  let phase: AgentPhase = "detecting";
  let talking = false; // true once someone is talking TO the agent
  let active = false;
  let listening = false; // recognition should be running
  let rec: SpeechRecognitionLike | null = null;
  let startedAt = 0;
  let quickEnds = 0;
  let buffer = "";
  let interim = "";
  let silenceTimer: unknown = null;
  let firstSpeechAt: number | null = null;
  let unclearShown = false;
  let inFlight = false;
  const turns: AgentTurn[] = [];

  function setPhase(p: AgentPhase) {
    phase = p;
    handlers.onPhase?.(p);
  }
  function captions() {
    handlers.onCaptions?.([...turns], interim);
  }
  function finished() {
    return !active || phase === "live_call" || phase === "mic_fail" || phase === "complete" || phase === "stopped";
  }

  function micFail(reason: string) {
    if (finished()) return;
    active = false;
    listening = false;
    clearTimer(silenceTimer);
    try {
      rec?.stop();
    } catch {
      // already stopped
    }
    rec = null;
    deps.synth?.cancel();
    setPhase("mic_fail");
    handlers.onMicFail?.(reason);
  }

  function openRecognition() {
    if (!deps.ctor) {
      micFail("no_recognition");
      return;
    }
    const r = new deps.ctor();
    rec = r;
    r.lang = SPEECH_LANGS[lang];
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      if (finished()) return;
      if (firstSpeechAt === null) firstSpeechAt = now();
      let heard = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const t = (res[0]?.transcript ?? "").trim();
        if (!t) continue;
        if (res.isFinal) {
          buffer = buffer ? `${buffer} ${t}` : t;
          quickEnds = 0; // real speech came through: not an interruption
        } else {
          heard += (heard ? " " : "") + t;
        }
      }
      interim = heard;
      captions();
      // End of turn: a final result followed by ~1.2 s with nothing new.
      clearTimer(silenceTimer);
      if (buffer) silenceTimer = setTimer(endOfTurn, END_OF_TURN_SILENCE_MS);
    };
    r.onerror = (e) => {
      const err = e?.error ?? "unknown";
      if (FATAL_MIC_ERRORS.has(err)) micFail(err);
    };
    r.onend = () => {
      rec = null;
      if (finished() || !listening) return;
      // Ended right after (re)starting, again and again: the mic is being
      // taken away — most likely a phone call on this same phone.
      quickEnds = now() - startedAt < QUICK_END_MS ? quickEnds + 1 : 0;
      if (quickEnds >= QUICK_ENDS_FOR_INTERRUPTION) {
        micFail("interrupted");
        return;
      }
      openRecognition();
    };
    startedAt = now();
    try {
      r.start();
    } catch {
      micFail("start_failed");
    }
  }

  function pauseListening() {
    listening = false;
    clearTimer(silenceTimer);
    try {
      rec?.stop();
    } catch {
      // already stopped
    }
  }

  function resumeListening() {
    if (finished()) return;
    listening = true;
    setPhase(talking ? "listening" : "detecting");
    if (!rec) openRecognition();
  }

  /** Speak only when someone is talking to me, and never on a live call. */
  function speak(text: string, after: () => void) {
    if (!talking || finished() || !text.trim() || !deps.synth) {
      after();
      return;
    }
    pauseListening();
    setPhase("speaking");
    const u = deps.makeUtterance(text);
    u.lang = SPEECH_LANGS[lang];
    const voices = deps.synth.getVoices?.() ?? [];
    const prefix = SPEECH_LANGS[lang].slice(0, 2).toLowerCase();
    const voice = voices.find((v) => v.lang?.toLowerCase().startsWith(prefix));
    if (voice) u.voice = voice;
    u.rate = 0.95;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      after();
    };
    u.onend = finish;
    u.onerror = finish;
    deps.synth.speak(u);
  }

  async function sendTurn() {
    if (finished()) return;
    inFlight = true;
    if (talking) {
      pauseListening();
      setPhase("thinking");
    }
    const reply = await deps.callAgent([...turns], lang);
    inFlight = false;
    if (finished()) return;
    if (!reply) {
      handlers.onError?.();
      resumeListening();
      return;
    }
    if (reply.context === "live_call" && !talking) {
      // (b) a two-person conversation: go silent and hand over to on-a-call mode.
      active = false;
      pauseListening();
      deps.synth?.cancel();
      setPhase("live_call");
      handlers.onLiveCall?.();
      return;
    }
    if (reply.context === "talking_to_me") talking = true;
    if (!talking) {
      // (d) unclear: stay silent; after ~10 s of speech offer the two chips.
      if (!unclearShown && firstSpeechAt !== null && now() - firstSpeechAt >= UNCLEAR_AFTER_MS) {
        unclearShown = true;
        handlers.onUnclear?.();
      }
      if (buffer) silenceTimer = setTimer(endOfTurn, END_OF_TURN_SILENCE_MS);
      return;
    }
    // (a) talking to me: speak the reply (≤2 sentences), then listen again.
    if (reply.say.trim()) {
      turns.push({ role: "agent", text: reply.say.trim() });
      captions();
    }
    if (reply.account_complete) {
      const account = reply.account.trim() || turns.filter((t) => t.role === "user").map((t) => t.text).join(" ");
      speak(reply.say, () => {
        if (!active) return;
        active = false;
        pauseListening();
        setPhase("complete");
        handlers.onComplete?.(account, reply.kind);
      });
      return;
    }
    speak(reply.say, resumeListening);
  }

  function endOfTurn() {
    if (finished() || inFlight) return;
    const text = buffer.trim();
    if (!text) return;
    buffer = "";
    interim = "";
    turns.push({ role: "user", text });
    captions();
    void sendTurn();
  }

  return {
    start() {
      if (active) return;
      active = true;
      listening = true;
      setPhase("detecting");
      openRecognition();
    },
    stop() {
      active = false;
      listening = false;
      clearTimer(silenceTimer);
      try {
        rec?.stop();
      } catch {
        // already stopped
      }
      rec = null;
      deps.synth?.cancel();
      setPhase("stopped");
    },
    submitText(text: string) {
      const t = text.trim();
      if (!t || finished()) return;
      talking = true;
      clearTimer(silenceTimer);
      buffer = "";
      interim = "";
      turns.push({ role: "user", text: t });
      captions();
      if (!inFlight) void sendTurn();
    },
    forceTalk() {
      if (finished()) return;
      talking = true;
      setPhase(phase === "detecting" ? "listening" : phase);
    },
    forceLiveCall() {
      if (finished()) return;
      active = false;
      pauseListening();
      deps.synth?.cancel();
      setPhase("live_call");
      handlers.onLiveCall?.();
    },
    phase: () => phase,
    turns: () => [...turns],
  };
}
