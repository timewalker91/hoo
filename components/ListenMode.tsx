"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, type Lang, type UiKey } from "../src/lib/i18n.ts";
import { getSpeechRecognitionCtor } from "../src/lib/speech.ts";
import {
  createListener,
  scanTranscript,
  warningRanges,
  type Listener,
  type LiveWarning,
} from "../src/lib/live-listen.ts";

type Stage = "consent" | "listening" | "stopped";

/**
 * Listen to a call on speaker from a second device. Transcript and warnings
 * live only in this component's memory; leaving the mode clears them.
 */
export function ListenMode({
  lang,
  busy,
  onCheck,
  onBack,
}: {
  lang: Lang;
  busy: boolean;
  /** Send the transcript once through the normal pipeline. */
  onCheck: (transcript: string) => void;
  onBack: () => void;
}) {
  const ui = getDict(lang).ui;
  const [stage, setStage] = useState<Stage>("consent");
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [warnings, setWarnings] = useState<LiveWarning[]>([]);
  const [fatal, setFatal] = useState(false);
  const warned = useRef(new Set<string>());
  const finalRef = useRef("");
  const listener = useRef<Listener | null>(null);

  // Stop listening when leaving the mode or the page.
  useEffect(() => () => listener.current?.stop(), []);

  function start() {
    const ctor = getSpeechRecognitionCtor(window);
    if (!ctor) {
      setFatal(true);
      return;
    }
    setFatal(false);
    setStage("listening");
    listener.current = createListener(ctor, lang, {
      onFinalChunk: (chunk) => {
        const next = finalRef.current ? `${finalRef.current} ${chunk}` : chunk;
        finalRef.current = next;
        setFinalText(next);
        // Code-only live warnings: the existing patterns, negation guard included.
        const fresh = scanTranscript(next, warned.current);
        if (fresh.length) setWarnings((w) => [...w, ...fresh]);
      },
      onInterim: setInterim,
      onListeningChange: setListening,
      onFatalError: () => setFatal(true),
    });
    listener.current.start();
  }

  function stopAndCheck() {
    listener.current?.stop();
    setStage("stopped");
    const t = finalText.trim();
    if (t) onCheck(t);
  }

  function back() {
    listener.current?.stop();
    finalRef.current = "";
    setFinalText("");
    setInterim("");
    setWarnings([]);
    warned.current.clear();
    onBack();
  }

  const stops = warnings.filter((w) => w.level === "stop");
  const cautions = warnings.filter((w) => w.level === "caution");

  if (stage === "consent") {
    return (
      <section className="listen" aria-labelledby="listen-consent">
        <p className="field-hint">{ui.listenWhat}</p>
        <p className="field-label" id="listen-consent">
          {ui.listenConsentIntro}
        </p>
        <p className="listen-consent-line" lang={lang}>
          “{ui.listenConsentLine}”
        </p>
        <div className="form-row">
          <button type="button" className="btn btn-primary" onClick={start}>
            {ui.listenConsentButton}
          </button>
          <button type="button" className="btn btn-secondary" onClick={back}>
            {ui.listenBack}
          </button>
        </div>
        {fatal && (
          <p className="error" role="alert">
            {ui.listenError}
          </p>
        )}
        <p className="field-hint mic-privacy">{ui.listenPrivacy}</p>
      </section>
    );
  }

  return (
    <section className="listen" aria-label={ui.listenTranscriptLabel}>
      <div aria-live="assertive">
        {stops.map((w) => (
          <p key={w.rule} className="live-banner live-banner--stop" role="alert">
            {ui[`live_${w.rule}` as UiKey]}
          </p>
        ))}
      </div>
      <div aria-live="polite">
        {cautions.map((w) => (
          <p key={w.rule} className="live-banner live-banner--caution">
            {ui[`live_${w.rule}` as UiKey]}
          </p>
        ))}
      </div>

      <p className="listen-status">
        <span className={`mic-dot${listening ? " mic-dot--on" : ""}`} aria-hidden="true" />{" "}
        {listening ? ui.listenListening : ui.listenPaused}
      </p>

      <div className="sheet listen-transcript" aria-label={ui.listenTranscriptLabel}>
        {finalText || interim ? (
          <p>
            <Highlighted text={finalText} warnings={warnings} />
            {interim && <span className="listen-interim"> {interim}</span>}
          </p>
        ) : (
          <p className="listen-empty">{ui.listenNothingYet}</p>
        )}
      </div>

      {fatal && (
        <p className="error" role="alert">
          {ui.listenError}
        </p>
      )}

      <div className="form-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !finalText.trim()}
          onClick={stopAndCheck}
        >
          {busy ? ui.checking : ui.listenStopCheck}
        </button>
        <button type="button" className="btn btn-secondary" onClick={back}>
          {ui.listenBack}
        </button>
      </div>
      <p className="field-hint mic-privacy">{ui.listenPrivacy}</p>
    </section>
  );
}

function Highlighted({ text, warnings }: { text: string; warnings: LiveWarning[] }) {
  const ranges = warningRanges(text, warnings);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  ranges.forEach((r, i) => {
    if (r.start > pos) parts.push(text.slice(pos, r.start));
    parts.push(
      <mark key={i} className={`hl live-hl live-hl--${r.level}`}>
        {text.slice(r.start, r.end)}
      </mark>,
    );
    pos = r.end;
  });
  if (pos < text.length) parts.push(text.slice(pos));
  return <>{parts}</>;
}
