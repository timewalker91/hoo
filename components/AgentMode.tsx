"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, type Lang } from "../src/lib/i18n.ts";
import { getSpeechRecognitionCtor } from "../src/lib/speech.ts";
import {
  createAgentLoop,
  type AgentApiReply,
  type AgentLoop,
  type AgentPhase,
  type SynthLike,
  type UtteranceLike,
} from "../src/lib/agent-loop.ts";
import type { AgentTurn } from "../src/lib/agent.ts";
import { Eyes, type EyesState } from "./Eyes.tsx";

/**
 * "Talk to Second Look": the agent listens silently first and detection
 * decides the mode (see src/lib/agent-loop.ts). It speaks only once someone
 * is talking to it, never on a call. Live captions of both sides, a big Stop,
 * override chips, and a typed fallback.
 */
export function AgentMode({
  lang,
  onLiveCall,
  onMicFail,
  onComplete,
  onTypeInstead,
  onBack,
}: {
  lang: Lang;
  onLiveCall: () => void;
  onMicFail: () => void;
  onComplete: (account: string, kind: AgentApiReply["kind"]) => void;
  onTypeInstead: () => void;
  onBack: () => void;
}) {
  const ui = getDict(lang).ui;
  const [phase, setPhase] = useState<AgentPhase>("detecting");
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [interim, setInterim] = useState("");
  const [unclear, setUnclear] = useState(false);
  const [error, setError] = useState<"error" | "off" | null>(null);
  const [typed, setTyped] = useState("");
  const loop = useRef<AgentLoop | null>(null);
  const handlersRef = useRef({ onLiveCall, onMicFail, onComplete });
  handlersRef.current = { onLiveCall, onMicFail, onComplete };

  useEffect(() => {
    const ctor = getSpeechRecognitionCtor(window);
    const synth: SynthLike | null =
      typeof window !== "undefined" && "speechSynthesis" in window
        ? (window.speechSynthesis as unknown as SynthLike)
        : null;
    const makeUtterance = (text: string): UtteranceLike =>
      new SpeechSynthesisUtterance(text) as unknown as UtteranceLike;
    const callAgent = async (t: AgentTurn[], l: Lang): Promise<AgentApiReply | null> => {
      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ turns: t, lang: l }),
        });
        if (res.status === 503) {
          const body = (await res.json().catch(() => null)) as { code?: string } | null;
          if (body?.code === "model_off") setError("off");
          else setError("error");
          return null;
        }
        if (!res.ok) {
          setError("error");
          return null;
        }
        setError(null);
        return (await res.json()) as AgentApiReply;
      } catch {
        setError("error");
        return null;
      }
    };
    const l = createAgentLoop(
      lang,
      { ctor, synth, makeUtterance, callAgent },
      {
        onPhase: setPhase,
        onCaptions: (t, i) => {
          setTurns(t);
          setInterim(i);
        },
        onLiveCall: () => handlersRef.current.onLiveCall(),
        onMicFail: () => handlersRef.current.onMicFail(),
        onUnclear: () => setUnclear(true),
        onComplete: (account, kind) => handlersRef.current.onComplete(account, kind),
      },
    );
    loop.current = l;
    l.start();
    return () => l.stop();
    // A new language means a new recognizer; restart the loop.
  }, [lang]);

  const eyes: EyesState =
    phase === "thinking" || phase === "complete" ? "thinking" : phase === "speaking" ? "speaking" : "listening";
  const status =
    phase === "thinking" ? ui.agentThinking : phase === "speaking" ? ui.agentSpeaking : phase === "complete" ? ui.agentChecking : null;

  function stop() {
    loop.current?.stop();
    onBack();
  }

  return (
    <section className="agent" aria-label={ui.homeTalk}>
      <div className="agent-head">
        <Eyes state={eyes} size="md" label={ui.eyesLabel} />
        <div className="agent-head-text">
          <h1 className="agent-title">{ui.agentListening}</h1>
          <p className="agent-hint">{ui.agentListeningHint}</p>
          {status && (
            <p className="agent-status" role="status">
              {status}
            </p>
          )}
        </div>
      </div>

      {unclear && <p className="agent-unclear">{ui.agentUnclear}</p>}
      <div className={`agent-chips${unclear ? " agent-chips--prompt" : ""}`}>
        <button type="button" className="chip-pill" onClick={() => loop.current?.forceLiveCall()}>
          {ui.agentChipCall}
        </button>
        <button
          type="button"
          className="chip-pill"
          onClick={() => {
            setUnclear(false);
            loop.current?.forceTalk();
          }}
        >
          {ui.agentChipTalk}
        </button>
        <button
          type="button"
          className="chip-pill chip-pill--quiet"
          onClick={() => {
            loop.current?.stop();
            onMicFail();
          }}
        >
          {ui.agentChipTap}
        </button>
      </div>

      {error && (
        <p className="error" role="alert">
          {error === "off" ? ui.agentOff : ui.agentError}{" "}
          <button type="button" className="link-btn" onClick={onTypeInstead}>
            {ui.homeType}
          </button>
        </p>
      )}

      <ol className="captions" aria-live="polite">
        {turns.map((t, i) => (
          <li key={i} className={`caption caption--${t.role}`}>
            <span className="caption-who">{t.role === "agent" ? ui.agentMe : ui.agentYou}</span>
            <span className="caption-text">{t.text}</span>
          </li>
        ))}
        {interim && (
          <li className="caption caption--user caption--interim">
            <span className="caption-who">{ui.agentYou}</span>
            <span className="caption-text">{interim}</span>
          </li>
        )}
      </ol>

      <form
        className="agent-type"
        onSubmit={(e) => {
          e.preventDefault();
          if (!typed.trim()) return;
          loop.current?.submitText(typed);
          setTyped("");
        }}
      >
        <label htmlFor="agent-typed" className="sr-only">
          {ui.agentTypeHere}
        </label>
        <input
          id="agent-typed"
          className="agent-type-input"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={ui.agentTypeHere}
          autoComplete="off"
        />
        <button type="submit" className="pill pill--ink pill--send">
          {ui.agentSend}
        </button>
      </form>

      <button type="button" className="pill pill--stop" onClick={stop}>
        <span className="stop-square" aria-hidden="true" />
        {ui.agentStop}
      </button>
      <p className="home-footer">{ui.homeNothingSaved}</p>
    </section>
  );
}
