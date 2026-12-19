"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, type Lang, type UiKey } from "../src/lib/i18n.ts";
import { getSpeechRecognitionCtor } from "../src/lib/speech.ts";
import { formatSeconds } from "../src/lib/format.ts";
import {
  createListener,
  scanTranscript,
  warningRanges,
  type Listener,
  type LiveWarning,
} from "../src/lib/live-listen.ts";
import {
  buildModelNote,
  canSendLiveAi,
  extractModelFindings,
  isFreshResponse,
  modelQuoteRanges,
  tailForLiveAi,
  type ListenAiResponse,
  type ModelFindings,
} from "../src/lib/live-ai.ts";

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
  // Live AI (amber notes only; red banners come from code patterns above).
  const [modelFindings, setModelFindings] = useState<ModelFindings | null>(null);
  const [aiStatus, setAiStatus] = useState<{ at: number; totalMs: number; model: string } | null>(null);
  const [tick, setTick] = useState(0);
  const stageRef = useRef<Stage>("consent");
  const listeningRef = useRef(false);
  const lastSentAtRef = useRef(0);
  const lastSentLenRef = useRef(0);
  const inFlightRef = useRef(false);
  const seqRef = useRef(0);
  const latestSeqRef = useRef(0);
  const langRef = useRef(lang);
  langRef.current = lang;

  // Stop listening when leaving the mode or the page.
  useEffect(() => () => listener.current?.stop(), []);

  // Every second while listening: refresh the "x s ago" line and, when the
  // gate allows (15 s since start/last send AND 80+ new characters AND
  // nothing in flight), send the last ~4000 characters to /api/listen.
  useEffect(() => {
    if (stage !== "listening") return;
    const id = setInterval(() => {
      setTick((t) => t + 1);
      const now = Date.now();
      const allowed = canSendLiveAi({
        now,
        lastSentAt: lastSentAtRef.current,
        finalLength: finalRef.current.length,
        lastSentLength: lastSentLenRef.current,
        inFlight: inFlightRef.current,
        listening: listeningRef.current && stageRef.current === "listening",
      });
      if (!allowed) return;
      inFlightRef.current = true;
      lastSentAtRef.current = now;
      lastSentLenRef.current = finalRef.current.length;
      const seq = ++seqRef.current;
      latestSeqRef.current = seq;
      const transcript = tailForLiveAi(finalRef.current);
      const reqLang = langRef.current;
      fetch("/api/listen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, lang: reqLang }),
      })
        .then(async (res) => (res.ok ? ((await res.json().catch(() => null)) as ListenAiResponse | null) : null))
        .then((data) => {
          inFlightRef.current = false;
          // Stale: listening stopped, or a newer request replaced this one.
          if (!isFreshResponse({ seq, latestSeq: latestSeqRef.current, listening: stageRef.current === "listening" && listeningRef.current })) {
            return;
          }
          if (!data) return;
          setModelFindings(extractModelFindings(data, finalRef.current, reqLang));
          setAiStatus({ at: Date.now(), totalMs: data.total_ms, model: data.model ?? "" });
        })
        .catch(() => {
          inFlightRef.current = false;
        });
    }, 1000);
    return () => clearInterval(id);
  }, [stage]);

  function start() {
    const ctor = getSpeechRecognitionCtor(window);
    if (!ctor) {
      setFatal(true);
      return;
    }
    setFatal(false);
    stageRef.current = "listening";
    lastSentAtRef.current = Date.now();
    lastSentLenRef.current = 0;
    inFlightRef.current = false;
    seqRef.current = 0;
    latestSeqRef.current = 0;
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
      onListeningChange: (v) => {
        listeningRef.current = v;
        setListening(v);
      },
      onFatalError: () => setFatal(true),
    });
    listener.current.start();
  }

  function stopAndCheck() {
    stageRef.current = "stopped";
    latestSeqRef.current = seqRef.current + 1; // any in-flight reply is now stale
    listener.current?.stop();
    setStage("stopped");
    const t = finalText.trim();
    if (t) onCheck(t);
  }

  function back() {
    stageRef.current = "consent";
    latestSeqRef.current = seqRef.current + 1;
    listener.current?.stop();
    finalRef.current = "";
    setFinalText("");
    setInterim("");
    setWarnings([]);
    setModelFindings(null);
    setAiStatus(null);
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
        {/* The model's reading is an amber note only — never a red banner. */}
        {modelFindings && (
          <p className="live-banner live-banner--caution live-banner--model">
            {buildModelNote(modelFindings, lang)}
          </p>
        )}
      </div>

      <p className="listen-status">
        <span className={`mic-dot${listening ? " mic-dot--on" : ""}`} aria-hidden="true" />{" "}
        {listening ? ui.listenListening : ui.listenPaused}
      </p>
      {aiStatus && (
        <p className="listen-ai-status" data-tick={tick}>
          {ui.liveAiStatus
            .replace("{ago}", String(Math.max(0, Math.round((Date.now() - aiStatus.at) / 1000))))
            .replace("{sec}", formatSeconds(aiStatus.totalMs))
            .replace("{model}", aiStatus.model || ui.modelUnknown)}
        </p>
      )}

      <div className="sheet listen-transcript" aria-label={ui.listenTranscriptLabel}>
        {finalText || interim ? (
          <p>
            <Highlighted text={finalText} warnings={warnings} model={modelFindings} />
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

type MarkRange = { start: number; end: number; level: "stop" | "caution" | "model" };

function Highlighted({
  text,
  warnings,
  model,
}: {
  text: string;
  warnings: LiveWarning[];
  model: ModelFindings | null;
}) {
  // Code-pattern hits first (stop / caution), then the model's quotes in the
  // gaps between them.
  const code = warningRanges(text, warnings);
  const ranges: MarkRange[] = [...code];
  for (const r of modelQuoteRanges(text, model)) {
    if (code.some((c) => r.start < c.end && c.start < r.end)) continue;
    ranges.push({ ...r, level: "model" });
  }
  ranges.sort((a, b) => a.start - b.start);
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
