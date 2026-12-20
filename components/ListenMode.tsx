"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, verdictText, type Lang, type UiKey } from "../src/lib/i18n.ts";
import { findQuoteRange } from "../src/lib/highlight.ts";
import {
  applyListenReading,
  applyOnlyUsAnswer,
  INITIAL_ONLY_US_STATE,
  onlyUsFailedFlag,
  shouldAskOnlyUs,
  type OnlyUsAnswer,
  type OnlyUsState,
} from "../src/lib/only-us.ts";
import { OnlyUsCard } from "./OnlyUsCard.tsx";
import { AlarmVerdict } from "./AlarmLight.tsx";
import { alarmVibrate } from "../src/lib/vibrate.ts";
import { Owl } from "./Owl.tsx";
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
  autoStart,
  banner,
  onMicFail,
}: {
  lang: Lang;
  busy: boolean;
  /** Send the transcript once through the normal pipeline. */
  onCheck: (transcript: string, onlyUsFailed: boolean) => void;
  onBack: () => void;
  /**
   * 12c: detection already heard a call (the agent switched here), so start
   * listening at once; the consent line stays on screen as a reminder.
   */
  autoStart?: boolean;
  /** e.g. "Sounds like you're on a call. I'll stay quiet and warn you on screen." */
  banner?: string;
  /** The mic can't start or was taken away → the Call Guard tap screen. */
  onMicFail?: () => void;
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
  // 10c: the "ask something only the real one would know" card (once per call).
  const [onlyUs, setOnlyUs] = useState<OnlyUsState>(INITIAL_ONLY_US_STATE);
  const onlyUsRef = useRef<OnlyUsState>(INITIAL_ONLY_US_STATE);
  function putOnlyUs(next: OnlyUsState) {
    onlyUsRef.current = next;
    setOnlyUs(next);
  }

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
        body: JSON.stringify({
          transcript,
          lang: reqLang,
          asked_only_us: shouldAskOnlyUs(onlyUsRef.current),
        }),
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
          // The card appears once, on the first reading that names an identity;
          // after that the model may flag a dodged question (amber only).
          const cur = onlyUsRef.current;
          const next = applyListenReading(cur, {
            claimed_identity: data.claimed_identity ?? "none",
            identity_quote: data.identity_quote ?? null,
            dodged_question: Boolean(data.dodged_question),
            dodge_quote: data.dodge_quote ?? null,
          });
          if (next !== cur) putOnlyUs(next);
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
      if (onMicFail) onMicFail();
      else setFatal(true);
      return;
    }
    setFatal(false);
    stageRef.current = "listening";
    lastSentAtRef.current = Date.now();
    lastSentLenRef.current = 0;
    inFlightRef.current = false;
    seqRef.current = 0;
    latestSeqRef.current = 0;
    putOnlyUs(INITIAL_ONLY_US_STATE);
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
      onFatalError: () => {
        if (onMicFail) onMicFail();
        else setFatal(true);
      },
    });
    listener.current.start();
  }

  // 12c: auto-start when detection switched here from the agent.
  useEffect(() => {
    if (autoStart) start();
    // Start once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A red alarm vibrates once where supported (always silent: no speech here).
  const redCount = warnings.filter((w) => w.level === "stop").length + (onlyUs.answer === "no" ? 1 : 0);
  const lastRed = useRef(0);
  useEffect(() => {
    if (redCount > lastRed.current) alarmVibrate();
    lastRed.current = redCount;
  }, [redCount]);

  function stopAndCheck() {
    stageRef.current = "stopped";
    latestSeqRef.current = seqRef.current + 1; // any in-flight reply is now stale
    listener.current?.stop();
    setStage("stopped");
    const t = finalText.trim();
    if (t) onCheck(t, onlyUsFailedFlag(onlyUsRef.current));
  }

  function answerOnlyUs(answer: OnlyUsAnswer) {
    putOnlyUs(applyOnlyUsAnswer(onlyUsRef.current, answer));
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
    putOnlyUs(INITIAL_ONLY_US_STATE);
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
      {banner && (
        <p className="listen-banner" role="status">
          {banner}
        </p>
      )}
      {autoStart && (
        <p className="listen-consent-reminder">
          {ui.listenConsentIntro} <strong lang={lang}>“{ui.listenConsentLine}”</strong>
        </p>
      )}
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
        {/* 10c: the model heard the caller dodge the question — amber prompt
            pointing at the card's red button. The AI never raises the alarm. */}
        {onlyUs.shown && onlyUs.answer === null && onlyUs.dodged && onlyUs.dodgeQuote && (
          <p className="live-banner live-banner--caution only-us-dodge">
            {ui.onlyUsDodge}: “{onlyUs.dodgeQuote}”
          </p>
        )}
        {/* The person tapped "couldn't answer / pushed back": their judgement
            raises the red alarm (code-side reason failed_only_us_check). */}
        {onlyUs.shown && onlyUs.answer === "no" && (
          <p className="live-banner live-banner--stop only-us-failed" role="alert">
            {ui.onlyUsFailedBanner}
          </p>
        )}
        {onlyUs.shown && onlyUs.answer === "yes" && (
          <p className="only-us-good" role="status">
            {ui.onlyUsGoodNote}
          </p>
        )}
      </div>

      <div className="listen-head">
        {/* Hoo, live: listening, or alarmed when a code pattern fires. */}
        <Owl
          state={
            stops.length > 0 || onlyUs.answer === "no"
              ? "alert-red"
              : cautions.length > 0 || modelFindings
                ? "alert-yellow"
                : listening
                  ? "listening"
                  : "calm"
          }
          size="sm"
          label={ui.eyesLabel}
        />
        <p className="listen-status">
          <span className={`mic-dot${listening ? " mic-dot--on" : ""}`} aria-hidden="true" />{" "}
          {listening ? ui.listenListening : ui.listenPaused}
        </p>
      </div>
      {aiStatus && (
        <p className="listen-ai-status" data-tick={tick}>
          {ui.liveAiStatus
            .replace("{ago}", String(Math.max(0, Math.round((Date.now() - aiStatus.at) / 1000))))
            .replace("{sec}", formatSeconds(aiStatus.totalMs))
            .replace("{model}", aiStatus.model || ui.modelUnknown)}
        </p>
      )}

      {/* 10c: the card slides up above the transcript, once per call. */}
      {onlyUs.shown && (
        <div className="only-us-slot">
          {onlyUs.answer === "no" && (
            <AlarmVerdict kind="alarm" title={verdictText(lang, "high_risk").title} />
          )}
          <OnlyUsCard
            lang={lang}
            identity={onlyUs.identity}
            quote={onlyUs.identityQuote}
            interactive={onlyUs.answer === null}
            onAnswer={answerOnlyUs}
            compact
          />
        </div>
      )}

      <div className="sheet listen-transcript" aria-label={ui.listenTranscriptLabel}>
        {finalText || interim ? (
          <p>
            <Highlighted
              text={finalText}
              warnings={warnings}
              model={modelFindings}
              dodgeQuote={onlyUs.answer === null ? onlyUs.dodgeQuote : null}
            />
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
  dodgeQuote,
}: {
  text: string;
  warnings: LiveWarning[];
  model: ModelFindings | null;
  /** The words where the caller dodged the only-us question (amber underline). */
  dodgeQuote?: string | null;
}) {
  // Code-pattern hits first (stop / caution), then the model's quotes in the
  // gaps between them.
  const code = warningRanges(text, warnings);
  const ranges: MarkRange[] = [...code];
  const dodge = dodgeQuote ? findQuoteRange(text, dodgeQuote) : null;
  if (dodge && !code.some((c) => dodge.start < c.end && c.start < dodge.end)) {
    ranges.push({ ...dodge, level: "caution" });
  }
  for (const r of modelQuoteRanges(text, model)) {
    if (ranges.some((c) => r.start < c.end && c.start < r.end)) continue;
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
