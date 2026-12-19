"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, type Lang } from "../src/lib/i18n.ts";
import { createDictation, getSpeechRecognitionCtor, type Dictation } from "../src/lib/speech.ts";

/**
 * "How voice works": the privacy note folded behind a small disclosure so the
 * Check button stays above the fold.
 */
export function VoiceNote({ lang }: { lang: Lang }) {
  const ui = getDict(lang).ui;
  return (
    <details className="voice-note">
      <summary>{ui.micHow}</summary>
      <p>{ui.micPrivacy}</p>
    </details>
  );
}

/** True only in a browser with the Web Speech API (checked after mount). */
export function useSpeechSupported(): boolean {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    setSupported(getSpeechRecognitionCtor(window) !== null);
  }, []);
  return supported;
}

/**
 * "Speak instead": dictates into one box. Renders nothing when the browser
 * has no speech recognition (the page then shows the keyboard-mic hint).
 */
export function MicButton({
  lang,
  onFinal,
  controls,
}: {
  lang: Lang;
  /** Called with each finished phrase; the caller appends it to its box. */
  onFinal: (text: string) => void;
  /** id of the box this button dictates into. */
  controls: string;
}) {
  const supported = useSpeechSupported();
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [failed, setFailed] = useState(false);
  const dictation = useRef<Dictation | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const ui = getDict(lang).ui;

  useEffect(() => () => dictation.current?.stop(), []);
  // A new page language needs a new recognizer.
  useEffect(() => {
    dictation.current?.stop();
    dictation.current = null;
  }, [lang]);

  if (!supported) return null;

  function toggle() {
    if (listening) {
      dictation.current?.stop();
      return;
    }
    const ctor = getSpeechRecognitionCtor(window);
    if (!ctor) return;
    setFailed(false);
    dictation.current = createDictation(ctor, lang, {
      onFinal: (t) => onFinalRef.current(t),
      onInterim: setInterim,
      onStop: () => setListening(false),
      onError: (err) => {
        if (err !== "no-speech" && err !== "aborted") setFailed(true);
      },
    });
    setListening(true);
    dictation.current.start();
  }

  return (
    <span className="mic">
      <button
        type="button"
        className="btn btn-secondary mic-btn"
        aria-pressed={listening}
        aria-controls={controls}
        onClick={toggle}
      >
        <span aria-hidden="true" className="mic-dot" />
        {listening ? ui.micStop : ui.micStart}
      </button>
      {listening && (
        <span className="mic-live" aria-live="polite">
          {interim || ui.micListening}
        </span>
      )}
      {failed && (
        <span className="mic-error" role="status">
          {ui.micError}
        </span>
      )}
    </span>
  );
}
