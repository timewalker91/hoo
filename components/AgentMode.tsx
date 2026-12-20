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
import { isMicDenied } from "../src/lib/call-entry.ts";
import { Owl, type OwlState } from "./Owl.tsx";
import { HangUpIcon, KeyboardIcon, SpeakerIcon } from "./Icons.tsx";

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * "Check with Hoo" — a full-viewport call screen (12g/12h/12i): it fills the
 * window (100dvh, no page scroll). Top: the owl + "Hoo" + a status
 * ("Listening · 0:12"); once captions or the call card appear the owl
 * shrinks to ~72 px and the name/status sit beside it. Middle: the captions
 * (newest at the bottom, the list itself scrolls) or the card. Bottom, always
 * visible: keyboard (type instead) on the left, the round red End in the
 * centre, an empty spacer on the right. Nothing is saved.
 *
 * There is no mode menu: detection is automatic. Hoo NEVER speaks on its own.
 * Talk-mode replies are text captions, each with a "Read aloud" button. When
 * detection hears a live call, the captions are cleared and a card offers
 * [I'm on a call — let Hoo listen] (only then does Hoo say the notice, once,
 * and on-a-call mode takes over).
 */
export function AgentMode({
  lang,
  onCallTold,
  onTapScreen,
  onMicFail,
  onComplete,
  onTypeInstead,
  onBack,
}: {
  lang: Lang;
  /** The notice was spoken: hand over to silent on-a-call mode. */
  onCallTold: () => void;
  /** Mic permission was denied and the person tapped "Tap instead": Call Guard. */
  onTapScreen: () => void;
  /** Mic failed and it wasn't a permission denial → Call Guard. */
  onMicFail: (reason: string) => void;
  onComplete: (account: string, kind: AgentApiReply["kind"]) => void;
  onTypeInstead: () => void;
  onBack: () => void;
}) {
  const ui = getDict(lang).ui;
  const [phase, setPhase] = useState<AgentPhase>("detecting");
  const [liveSource, setLiveSource] = useState<"detected" | "manual" | null>(null);
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [interim, setInterim] = useState("");
  const [unclear, setUnclear] = useState(false);
  const [error, setError] = useState<"error" | "off" | null>(null);
  const [denied, setDenied] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [seconds, setSeconds] = useState(0);
  const loop = useRef<AgentLoop | null>(null);
  const captionsRef = useRef<HTMLOListElement | null>(null);
  const handlersRef = useRef({ onCallTold, onTapScreen, onMicFail, onComplete });
  handlersRef.current = { onCallTold, onTapScreen, onMicFail, onComplete };

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Keep the newest line in view by scrolling the captions list itself (the
  // page never scrolls).
  useEffect(() => {
    const list = captionsRef.current;
    if (!list) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    list.scrollTo({ top: list.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [turns, interim]);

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
          setError(body?.code === "model_off" ? "off" : "error");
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
        onPhase: (p) => {
          setPhase(p);
          if (p === "detecting" || p === "listening" || p === "thinking") setLiveSource(null);
        },
        onCaptions: (t, i) => {
          setTurns(t);
          setInterim(i);
        },
        onLiveCall: (source) => {
          setLiveSource(source);
          // The "I'm on a call" chip (only shown when detection is unclear):
          // the person already said it's a call, so say the notice right away
          // (the card is only for detection).
          if (source === "manual") loop.current?.acceptLiveCall();
        },
        onCallTold: () => handlersRef.current.onCallTold(),
        onMicFail: (reason) => {
          // Permission denied is not "on a call": say so, offer tap / type.
          if (isMicDenied(reason)) setDenied(true);
          else handlersRef.current.onMicFail(reason);
        },
        onUnclear: () => setUnclear(true),
        onComplete: (account, kind) => handlersRef.current.onComplete(account, kind),
      },
    );
    loop.current = l;
    l.start();
    return () => l.stop();
    // A new language means a new recognizer; restart the loop.
  }, [lang]);

  const owl: OwlState =
    phase === "thinking" || phase === "complete"
      ? "thinking"
      : phase === "speaking"
        ? "speaking"
        : phase === "live_call"
          ? "calm"
          : "listening";
  const status =
    phase === "thinking"
      ? ui.agentThinking
      : phase === "speaking"
        ? ui.agentSpeaking
        : phase === "complete"
          ? ui.agentChecking
          : phase === "live_call"
            ? ui.agentStatusPaused
            : `${ui.agentStatusListening} · ${formatTimer(seconds)}`;
  const showCallCard = phase === "live_call" && liveSource === "detected";
  // Once the conversation (or the card) is on screen, the header goes compact.
  const compact = turns.length > 0 || interim !== "" || showCallCard;

  function end() {
    loop.current?.stop();
    onBack();
  }

  function tapScreen() {
    loop.current?.stop();
    handlersRef.current.onTapScreen();
  }

  if (denied) {
    return (
      <section className="callscreen callscreen--denied" aria-label={ui.homeTalk}>
        <header className="callscreen-top">
          <div className="callscreen-owl">
            <Owl state="calm" size="lg" label={ui.eyesLabel} />
          </div>
          <div className="callscreen-id">
            <p className="callscreen-name">Hoo</p>
            <p className="callscreen-status">{ui.agentStatusPaused}</p>
          </div>
        </header>
        <div className="callscreen-body">
          <p className="callscreen-denied" role="alert">
            {ui.agentMicDenied}
          </p>
          <div className="callscreen-denied-actions">
            <button type="button" className="pill pill--ink" onClick={tapScreen}>
              {ui.agentTapInstead}
            </button>
            <button type="button" className="pill pill--call" onClick={onTypeInstead}>
              {ui.agentTypeInstead}
            </button>
          </div>
        </div>
        <div className="callbar">
          <span className="callbar-spacer" aria-hidden="true" />
          <div className="callbar-end-wrap">
            <button type="button" className="callbar-end" aria-label={ui.agentEnd} onClick={end}>
              <HangUpIcon />
            </button>
            <span className="callbar-end-label" aria-hidden="true">
              {ui.agentEnd}
            </span>
          </div>
          <span className="callbar-spacer" aria-hidden="true" />
        </div>
        <p className="callscreen-saved">{ui.homeNothingSaved}</p>
      </section>
    );
  }

  return (
    <section className={`callscreen${compact ? " callscreen--compact" : ""}`} aria-label={ui.homeTalk}>
      <header className="callscreen-top">
        <div className="callscreen-owl">
          <Owl state={owl} size="lg" label={ui.eyesLabel} />
        </div>
        <div className="callscreen-id">
          <p className="callscreen-name">Hoo</p>
          <p className="callscreen-status" role="status">
            {status}
          </p>
        </div>
      </header>

      <div className={`callscreen-body${showCallCard ? " callscreen-body--card" : ""}`}>
        {showCallCard ? (
          <div className="callcard" role="region" aria-label={ui.agentCallCardTitle}>
            <p className="callcard-title">{ui.agentCallCardTitle}</p>
            <button
              type="button"
              className="pill pill--ink callcard-primary"
              onClick={() => loop.current?.acceptLiveCall()}
            >
              {ui.agentCallCardButton}
            </button>
            <p className="callcard-note">{ui.agentCallCardNote}</p>
            <div className="callcard-links">
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setLiveSource(null);
                  loop.current?.forceTalk();
                }}
              >
                {ui.agentCallCardTalk}
              </button>
            </div>
          </div>
        ) : (
          <ol className="callscreen-captions" aria-live="polite" ref={captionsRef}>
            {turns.length === 0 && !interim && (
              <li className="callscreen-start">
                <span className="callscreen-start-main">{ui.agentListening}</span>
                <span className="callscreen-start-sub">{ui.agentListeningHint}</span>
              </li>
            )}
            {turns.map((t, i) => (
              <li key={i} className={`bubble bubble--${t.role}`}>
                <span className="bubble-text">{t.text}</span>
                {t.role === "agent" && (
                  <button type="button" className="read-aloud" onClick={() => loop.current?.readAloud(t.text)}>
                    <SpeakerIcon />
                    {ui.readAloud}
                  </button>
                )}
              </li>
            ))}
            {interim && <li className="bubble bubble--user bubble--interim">{interim}</li>}
          </ol>
        )}

        {unclear && !showCallCard && (
          <div className="callscreen-unclear">
            <p>{ui.agentUnclear}</p>
            <div className="callscreen-unclear-chips">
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
            </div>
          </div>
        )}

        {error && (
          <p className="error callscreen-error" role="alert">
            {error === "off" ? ui.agentOff : ui.agentError}{" "}
            <button type="button" className="link-btn" onClick={onTypeInstead}>
              {ui.homeType}
            </button>
          </p>
        )}
      </div>

      {typing && !showCallCard && (
        <form
          className="callscreen-type"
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
            autoFocus
          />
          <button type="submit" className="pill pill--ink pill--send">
            {ui.agentSend}
          </button>
        </form>
      )}

      <div className="callbar">
        <button
          type="button"
          className="callbar-btn"
          aria-pressed={typing}
          aria-label={ui.agentKeyboard}
          onClick={() => setTyping((t) => !t)}
        >
          <KeyboardIcon />
        </button>
        <div className="callbar-end-wrap">
          <button type="button" className="callbar-end" aria-label={ui.agentEnd} onClick={end}>
            <HangUpIcon />
          </button>
          <span className="callbar-end-label" aria-hidden="true">
            {ui.agentEnd}
          </span>
        </div>
        <span className="callbar-spacer" aria-hidden="true" />
      </div>
      <p className="callscreen-saved">{ui.homeNothingSaved}</p>
    </section>
  );
}
