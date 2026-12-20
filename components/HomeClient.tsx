"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { LANGS, getDict, type Lang } from "../src/lib/i18n.ts";
import {
  checkReducer,
  INITIAL_CHECK_STATE,
  isHeicFile,
  requestCheck,
  type CheckOutcomeForUi,
  type CheckPayload,
} from "../src/lib/client-check.ts";
import {
  INITIAL_KIND,
  kindOnExample,
  kindOnManualPick,
  kindOnTextChange,
  type ComposeKind,
  type KindState,
} from "../src/lib/compose-kind.ts";
import { CALL_FIELDS, CALL_QUESTION_KEYS } from "../src/lib/call.ts";
import { appendTranscript } from "../src/lib/speech.ts";
import { SHARED_STORAGE_KEY, type SharedPayload } from "../src/lib/share-target.ts";
import { Wordmark } from "./Wordmark.tsx";
import { Owl } from "./Owl.tsx";
import { ArrowIcon, BackIcon, ImageIcon, MicIcon } from "./Icons.tsx";
import { ResultView } from "./ResultView.tsx";
import { MicButton, useSpeechSupported, VoiceNote } from "./MicButton.tsx";
import { ListenMode } from "./ListenMode.tsx";
import { AgentMode } from "./AgentMode.tsx";
import { CallGuard } from "./CallGuard.tsx";
import { buildGuardSummary, type CallGuardReason } from "../src/lib/call-guard.ts";
import { speakLine, verdictSpeech } from "../src/lib/speak.ts";

const MAX_TEXT_LENGTH = 8000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const LANG_LABELS: Record<Lang, string> = {
  en: "English",
  zh: "中文",
  es: "Español",
};

// The one example behind the small "Try an example" link (fake withdrawal fee).
const EXAMPLE_WITHDRAWAL =
  "Your account on vaultpath-invest.example now shows $86,400 in profit! You just need to pay the 10% withdrawal tax of $8,640 before the funds can be released. Send it via USDT to the wallet address in the app.";

/** Which screen is showing. Every path ends in the same /api/check result. */
export type View = "home" | "agent" | "compose" | "call" | "guard" | "result";

/**
 * Step 12 home: phone-first. The agent (a second pair of eyes), a headline,
 * and two big thumb-reachable buttons — "I'm on a call right now" and
 * "Tell me what happened" — with small links for typing/pasting or adding a
 * screenshot. The composer (11a: one box, kind auto-detected) opens from
 * "Type or paste instead".
 */
export function HomeClient({ hasKey }: { hasKey: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const [view, setView] = useState<View>("home");
  const [text, setText] = useState("");
  const [kindState, setKindState] = useState<KindState>(INITIAL_KIND);
  const [imageChecked, setImageChecked] = useState(false);
  const [check, dispatch] = useReducer(checkReducer, INITIAL_CHECK_STATE);
  const { loading, result, checkedText, source } = check;
  const error = check.error ? getDict(lang).ui[check.error] : null;
  const [lastPayload, setLastPayload] = useState<CheckPayload | null>(null);
  const [stampKey, setStampKey] = useState(0);
  // How the on-a-call screen was reached: auto-detected (start at once) or not.
  const [callAuto, setCallAuto] = useState(false);
  const [guardIntro, setGuardIntro] = useState<string | undefined>(undefined);
  const topRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechSupported = useSpeechSupported();

  const ui = getDict(lang).ui;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Android "Share → Hoo": /share left the payload in sessionStorage
  // (never in the URL). Read it once, remove it, and check it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("shared") !== "1") return;
    window.history.replaceState(null, "", "/");
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(SHARED_STORAGE_KEY);
      sessionStorage.removeItem(SHARED_STORAGE_KEY);
    } catch {
      return;
    }
    if (!raw) return;
    let shared: SharedPayload;
    try {
      shared = JSON.parse(raw) as SharedPayload;
    } catch {
      return;
    }
    if (shared.kind === "text") {
      setText(shared.text);
      setKindState(kindOnTextChange(INITIAL_KIND, shared.text));
      setView("compose");
      void postCheck({ text: shared.text, mode: "text" }, lang);
    } else if (shared.kind === "image") {
      setImageChecked(true);
      void postCheck({ image: shared.dataUrl }, lang);
    } else if (shared.kind === "error") {
      setView("compose");
      dispatch({ type: "fail", error: shared.error });
    }
    // Run once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Each new check clears the previous result first (see checkReducer), so a
   * failed screenshot can never leave an older result on screen. Returns the
   * outcome so the voice agent can speak the verdict.
   */
  async function postCheck(payload: CheckPayload, langToCheck: Lang): Promise<CheckOutcomeForUi | null> {
    if ("text" in payload) {
      const trimmed = payload.text.trim();
      if (!trimmed) {
        dispatch({ type: "invalid", error: "errorEmpty" });
        return null;
      }
      if (trimmed.length > MAX_TEXT_LENGTH) {
        dispatch({ type: "invalid", error: "errorTooLong" });
        return null;
      }
      payload = { ...payload, text: trimmed };
    }
    dispatch({ type: "start" });
    const outcome = await requestCheck(payload, langToCheck);
    dispatch(outcome);
    if (outcome.type === "success") {
      setLastPayload(payload);
      setStampKey((k) => k + 1);
      setView("result");
      requestAnimationFrame(() => {
        topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    } else {
      setLastPayload(null);
    }
    return outcome;
  }

  function changeLang(next: Lang) {
    setLang(next);
    if (lastPayload && view === "result") {
      // Re-check the same message so the verdict text, actions and tracker
      // come back in the new language.
      void postCheck(lastPayload, next);
    }
  }

  function goHome() {
    setView("home");
    setCallAuto(false);
    setGuardIntro(undefined);
    dispatch({ type: "reset" });
  }

  /** The agent heard a two-person conversation: go silent, on-a-call mode. */
  function agentHeardCall() {
    setCallAuto(true);
    setView("call");
  }

  /** The mic can't start or was taken away: the phone is probably on a call. */
  function micUnavailable() {
    setGuardIntro(ui.agentMicFail);
    setView("guard");
  }

  /** The agent says the account is complete: code checks it; then speak the result. */
  async function agentComplete(account: string, kind: "call" | "message" | "email") {
    const payload: CheckPayload =
      kind === "call" ? { text: account, mode: "call" } : { text: account, mode: kind === "email" ? "email" : "text" };
    const outcome = await postCheck(payload, lang);
    if (outcome?.type === "success") speakLine(verdictSpeech(outcome.result, lang), lang);
  }

  function guardHungUp(reasons: CallGuardReason[], onlyUsFailed: boolean) {
    void postCheck(
      {
        text: buildGuardSummary(lang, reasons, onlyUsFailed),
        mode: "call",
        call_guard: reasons,
        ...(onlyUsFailed ? { only_us_failed: true } : {}),
      },
      lang,
    );
  }

  function handleImageFile(file: File) {
    if (isHeicFile(file)) {
      setView("compose");
      dispatch({ type: "fail", error: "errorHeic" });
      return;
    }
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setView("compose");
      dispatch({ type: "fail", error: "errorImageType" });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setView("compose");
      dispatch({ type: "fail", error: "errorImageTooBig" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageChecked(true);
        void postCheck({ image: reader.result }, lang);
      } else {
        dispatch({ type: "fail", error: "errorVisionFailed" });
      }
    };
    reader.onerror = () => dispatch({ type: "fail", error: "errorVisionFailed" });
    reader.readAsDataURL(file);
  }

  function onScreenshotPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) handleImageFile(file);
  }

  function onTextChange(value: string) {
    setText(value);
    setImageChecked(false);
    setKindState((s) => kindOnTextChange(s, value));
  }

  function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const files = e.clipboardData?.files;
    if (!files || files.length === 0) return;
    const image = Array.from(files).find((f) => f.type.startsWith("image/"));
    if (image) {
      e.preventDefault();
      handleImageFile(image);
    }
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;
    const image = Array.from(files).find((f) => f.type.startsWith("image/"));
    if (image) {
      e.preventDefault();
      handleImageFile(image);
    }
  }

  function onCallCheck(transcript: string, onlyUsFailed: boolean) {
    void postCheck(
      { mode: "call_transcript", transcript, ...(onlyUsFailed ? { only_us_failed: true } : {}) },
      lang,
    );
  }

  function fillExample() {
    setKindState(kindOnExample());
    setImageChecked(false);
    setText(EXAMPLE_WITHDRAWAL);
  }

  function pickScreenshot() {
    if (!hasKey) {
      setView("compose");
      return;
    }
    fileInputRef.current?.click();
  }

  const placeholder = kindState.kind === "call" ? ui.callPlaceholder : ui.placeholder;

  const topbar = (
    <header className="topbar">
      <Wordmark />
      <nav className="lang-switch" aria-label="Language">
        {LANGS.map((l) => (
          <button key={l} type="button" aria-pressed={lang === l} onClick={() => changeLang(l)} lang={l}>
            {LANG_LABELS[l]}
          </button>
        ))}
      </nav>
    </header>
  );

  return (
    <main className={`app app--${view}`}>
      <div ref={topRef} />
      {topbar}

      {/* One hidden file input for every "Add a screenshot" control. */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onScreenshotPicked}
      />

      {view === "home" && (
        <section className="home" aria-labelledby="home-headline">
          <Owl state={loading ? "thinking" : "calm"} size="xl" label={ui.eyesLabel} />
          <h1 id="home-headline" className="home-headline">
            {ui.homeHeadlineA}
            {lang === "zh" ? "" : " "}
            <span className="hl-mark">{ui.homeHeadlineB}</span>
            {lang === "zh" ? "" : " "}
            {ui.homeHeadlinePost}
          </h1>
          <p className="home-lede">{ui.homeLine}</p>
          {/* ONE main button: the agent listens first, and detection decides the mode. */}
          <div className="home-actions">
            <button type="button" className="pill pill--ink pill--talk" onClick={() => setView("agent")}>
              <MicIcon />
              {ui.homeTalk}
            </button>
          </div>
          <p className="home-links">
            <button type="button" className="link-btn" onClick={() => setView("compose")}>
              {ui.homeType}
            </button>
            <span aria-hidden="true"> · </span>
            <button type="button" className="link-btn" onClick={pickScreenshot}>
              {ui.homeShot}
            </button>
          </p>
          <p className="home-footer">{ui.homeNothingSaved}</p>
        </section>
      )}

      {view === "agent" && (
        <section className="panel">
          <AgentMode
            lang={lang}
            onLiveCall={agentHeardCall}
            onMicFail={micUnavailable}
            onComplete={(account, kind) => void agentComplete(account, kind)}
            onTypeInstead={() => setView("compose")}
            onBack={goHome}
          />
        </section>
      )}

      {view === "call" && (
        <section className="panel">
          <button type="button" className="back-pill" onClick={goHome}>
            <BackIcon /> {ui.backHome}
          </button>
          <ListenMode
            lang={lang}
            busy={loading}
            onCheck={onCallCheck}
            onBack={goHome}
            autoStart={callAuto}
            banner={callAuto ? ui.agentLiveCallBanner : undefined}
            onMicFail={micUnavailable}
          />
        </section>
      )}

      {view === "guard" && (
        <section className="panel">
          <button type="button" className="back-pill" onClick={goHome}>
            <BackIcon /> {ui.backHome}
          </button>
          <CallGuard lang={lang} busy={loading} intro={guardIntro} onHungUp={guardHungUp} />
        </section>
      )}

      {view === "compose" && (
        <section className="panel">
          <button type="button" className="back-pill" onClick={goHome}>
            <BackIcon /> {ui.backHome}
          </button>
          <form
            className="compose"
            onSubmit={(e) => {
              e.preventDefault();
              const payload: CheckPayload =
                kindState.kind === "call" ? { text, mode: "call" } : { text, mode: kindState.kind };
              void postCheck(payload, lang);
            }}
          >
            <div className="composer">
              {/* Quiet, editable: what kind of message the box is being checked as. */}
              <p className="kind-line">
                <span className="kind-dot" aria-hidden="true" />
                <span className="kind-label">{ui.kindLabel}</span>{" "}
                {imageChecked ? (
                  <span className="kind-static">{ui.modeScreenshot}</span>
                ) : (
                  <select
                    className="kind-select"
                    aria-label={ui.kindLabel}
                    value={kindState.kind}
                    onChange={(e) => setKindState(kindOnManualPick(e.target.value as ComposeKind))}
                  >
                    <option value="text">{ui.kindText}</option>
                    <option value="email">{ui.modeEmail}</option>
                    <option value="call">{ui.kindCall}</option>
                  </select>
                )}
              </p>
              <label htmlFor="message" className="sr-only">
                {ui.messageLabel}
              </label>
              <div className="composer-field" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
                <textarea
                  id="message"
                  name="message"
                  rows={5}
                  value={text}
                  onChange={(e) => onTextChange(e.target.value)}
                  onPaste={onPaste}
                  placeholder={placeholder}
                />
              </div>
              <div className="composer-foot">
                <div className="composer-tools">
                  {hasKey ? (
                    <button type="button" className="tool" disabled={loading} onClick={pickScreenshot}>
                      <ImageIcon />
                      {ui.screenshotButton}
                    </button>
                  ) : (
                    <button type="button" className="tool tool--soon" aria-disabled="true" title={ui.screenshotSoon}>
                      {ui.screenshotButton}
                      <span className="soon-tag">({ui.screenshotSoon})</span>
                    </button>
                  )}
                  {speechSupported && (
                    <MicButton
                      lang={lang}
                      controls="message"
                      onFinal={(t) => {
                        setImageChecked(false);
                        setText((cur) => appendTranscript(cur, t));
                      }}
                    />
                  )}
                </div>
                <button type="submit" className="pill pill--ink pill--check" disabled={loading}>
                  {loading ? ui.checking : ui.checkButton} <ArrowIcon />
                </button>
              </div>
            </div>

            {kindState.kind === "call" && !imageChecked && (
              <details className="call-guide">
                <summary>{ui.callGuideSummary}</summary>
                <ul className="call-guide-list">
                  {CALL_FIELDS.map((f) => (
                    <li key={f}>{ui[CALL_QUESTION_KEYS[f]]}</li>
                  ))}
                </ul>
                <p className="field-hint">{ui.callLiveCaptions}</p>
                <p className="field-hint">{ui.callIphoneRecording}</p>
              </details>
            )}

            <div className="compose-below">
              <button type="button" className="link-btn" onClick={fillExample}>
                {ui.examplesLabel}
              </button>
              {speechSupported && <VoiceNote lang={lang} />}
              <span className="compose-saved">{ui.homeNothingSaved}</span>
            </div>
          </form>
        </section>
      )}

      {error && view !== "result" && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {view === "result" && result && checkedText !== null && (
        <section className="panel panel--result" aria-live="polite">
          <button type="button" className="back-pill" onClick={goHome}>
            <BackIcon /> {ui.checkAnother}
          </button>
          <ResultView
            result={result}
            lang={result.lang}
            messageText={checkedText}
            stampKey={stampKey}
            source={source ?? undefined}
          />
        </section>
      )}
    </main>
  );
}
