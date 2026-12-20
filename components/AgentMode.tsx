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
import { HangUpIcon, KeyboardIcon, MoreIcon, SpeakerIcon } from "./Icons.tsx";

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * "Check with Hoo" — laid out like a phone call with an assistant (12g/12h):
 * a big owl in its live state with "Hoo" and a status ("Listening · 0:12"),
 * live captions in the middle (newest at the bottom), and a call bar at the
 * bottom: keyboard (type instead), a round red End, and an options menu
 * ("I'm on a call" / "Talk to me" / "Tap screen instead").
 *
 * Hoo NEVER speaks on its own. Talk-mode replies are text captions, each with
 * a "Read aloud" button. When detection hears a live call, the captions are
 * cleared and a card offers [I'm on a call — let Hoo listen] (only then does
 * Hoo say the notice, once, and on-a-call mode takes over).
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
  /** "Tap screen instead": Call Guard. */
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [seconds, setSeconds] = useState(0);
  const loop = useRef<AgentLoop | null>(null);
  const captionsEnd = useRef<HTMLLIElement | null>(null);
  const handlersRef = useRef({ onCallTold, onTapScreen, onMicFail, onComplete });
  handlersRef.current = { onCallTold, onTapScreen, onMicFail, onComplete };

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    captionsEnd.current?.scrollIntoView({ block: "end", behavior: "smooth" });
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
          // Chosen from the menu / chips: the person already said it's a call,
          // so say the notice right away (the card is only for detection).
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
        <div className="callscreen-top">
          <Owl state="calm" size="lg" label={ui.eyesLabel} />
          <p className="callscreen-name">Hoo</p>
        </div>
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
      </section>
    );
  }

  return (
    <section className="callscreen" aria-label={ui.homeTalk}>
      <div className="callscreen-top">
        <Owl state={owl} size="lg" label={ui.eyesLabel} />
        <p className="callscreen-name">Hoo</p>
        <p className="callscreen-status" role="status">
          {status}
        </p>
      </div>

      {showCallCard ? (
        <div className="callcard" role="region" aria-label={ui.agentCallCardTitle}>
          <p className="callcard-title">{ui.agentCallCardTitle}</p>
          <button type="button" className="pill pill--ink callcard-primary" onClick={() => loop.current?.acceptLiveCall()}>
            {ui.agentCallCardButton}
          </button>
          <p className="callcard-note">{ui.agentCallCardNote}</p>
          <p className="callcard-links">
            <button type="button" className="link-btn" onClick={tapScreen}>
              {ui.agentChipTap}
            </button>
            <span aria-hidden="true"> · </span>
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
          </p>
        </div>
      ) : (
        <ol className="callscreen-captions" aria-live="polite">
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
                <button
                  type="button"
                  className="read-aloud"
                  onClick={() => loop.current?.readAloud(t.text)}
                >
                  <SpeakerIcon />
                  {ui.readAloud}
                </button>
              )}
            </li>
          ))}
          {interim && <li className="bubble bubble--user bubble--interim">{interim}</li>}
          <li ref={captionsEnd} className="callscreen-anchor" aria-hidden="true" />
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
        <p className="error" role="alert">
          {error === "off" ? ui.agentOff : ui.agentError}{" "}
          <button type="button" className="link-btn" onClick={onTypeInstead}>
            {ui.homeType}
          </button>
        </p>
      )}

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
        <div className="callbar-menu-wrap">
          <button
            type="button"
            className="callbar-btn"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={ui.agentModes}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <MoreIcon />
          </button>
          {menuOpen && (
            <div className="callbar-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  loop.current?.forceLiveCall();
                }}
              >
                {ui.agentChipCall}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setUnclear(false);
                  setLiveSource(null);
                  loop.current?.forceTalk();
                }}
              >
                {ui.agentChipTalk}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  tapScreen();
                }}
              >
                {ui.agentChipTap}
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="callscreen-saved">{ui.homeNothingSaved}</p>
    </section>
  );
}
