"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { LANGS, getDict, type Lang } from "../src/lib/i18n.ts";
import {
  checkReducer,
  INITIAL_CHECK_STATE,
  isHeicFile,
  requestCheck,
  type CheckPayload,
} from "../src/lib/client-check.ts";
import { SHARED_STORAGE_KEY, type SharedPayload } from "../src/lib/share-target.ts";
import type { UiKey } from "../src/lib/i18n.ts";
import {
  CALL_FIELDS,
  CALL_QUESTION_KEYS,
  hasAnyCallAnswer,
  type CallAnswers,
} from "../src/lib/call.ts";
import { ResultView } from "./ResultView.tsx";
import { ExampleCard } from "./ExampleCard.tsx";
import { Wordmark } from "./Wordmark.tsx";
import { MicButton, useSpeechSupported, VoiceNote } from "./MicButton.tsx";
import { ListenMode } from "./ListenMode.tsx";
import { appendTranscript } from "../src/lib/speech.ts";

const MAX_TEXT_LENGTH = 8000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const LANG_LABELS: Record<Lang, string> = {
  en: "English",
  zh: "中文",
  es: "Español",
};

// Three examples from the test set (filled into the box when tapped).
const EXAMPLES: Record<"withdrawal" | "toll" | "bank", string> = {
  withdrawal:
    "Your account on vaultpath-invest.example now shows $86,400 in profit! You just need to pay the 10% withdrawal tax of $8,640 before the funds can be released. Send it via USDT to the wallet address in the app.",
  toll: "Sunrise Tolls: You have an unpaid toll balance of $6.85 for your recent trip. Pay within 24 hours or late fees will be added. Visit sunrise-tollpay.example",
  bank: "Valley Bank Fraud Alert: We blocked a suspicious $387.00 purchase on your card ending 4421. We will NEVER call or text to ask for your PIN, password, or a one-time code. If you don't recognize this charge, call the number on the back of your card.",
};

type Payload = CheckPayload;

/** The ways a message can reach the person. Each feeds the same pipeline. */
const MODES = ["text", "email", "screenshot", "call"] as const;
type Mode = (typeof MODES)[number];
const MODE_LABEL_KEYS: Record<Mode, UiKey> = {
  text: "modeText",
  email: "modeEmail",
  screenshot: "modeScreenshot",
  call: "modeCall",
};

export function HomeClient({ hasKey }: { hasKey: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [emailText, setEmailText] = useState("");
  const [emailLink, setEmailLink] = useState("");
  const [callAnswers, setCallAnswers] = useState<CallAnswers>({});
  const speechSupported = useSpeechSupported();
  const [callView, setCallView] = useState<"questions" | "listen">("questions");
  const [check, dispatch] = useReducer(checkReducer, INITIAL_CHECK_STATE);
  const { loading, result, checkedText, source } = check;
  const error = check.error ? getDict(lang).ui[check.error] : null;
  const [lastPayload, setLastPayload] = useState<Payload | null>(null);
  const [stampKey, setStampKey] = useState(0);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const ui = getDict(lang).ui;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Android "Share → Second Look": /share left the payload in sessionStorage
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
      setMode("text");
      setText(shared.text);
      void postCheck({ text: shared.text, mode: "text" }, lang);
    } else if (shared.kind === "image") {
      setMode("screenshot");
      void postCheck({ image: shared.dataUrl }, lang);
    } else {
      setMode(shared.error === "errorEmpty" || shared.error === "errorRateLimited" ? "text" : "screenshot");
      dispatch({ type: "fail", error: shared.error });
    }
    // Run once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Each new check clears the previous result first (see checkReducer), so a
  // failed screenshot can never leave an older text result on screen.
  async function postCheck(payload: Payload, langToCheck: Lang) {
    if ("call" in payload) {
      if (!hasAnyCallAnswer(payload.call)) {
        dispatch({ type: "invalid", error: "errorCallEmpty" });
        return;
      }
    }
    if ("text" in payload) {
      const trimmed = payload.text.trim();
      if (!trimmed) {
        dispatch({ type: "invalid", error: "errorEmpty" });
        return;
      }
      if (trimmed.length > MAX_TEXT_LENGTH) {
        dispatch({ type: "invalid", error: "errorTooLong" });
        return;
      }
      const link = "link" in payload ? payload.link?.trim() : undefined;
      payload = { ...payload, text: trimmed, ...(link ? { link } : { link: undefined }) };
    }
    dispatch({ type: "start" });
    const outcome = await requestCheck(payload, langToCheck);
    dispatch(outcome);
    if (outcome.type === "success") {
      setLastPayload(payload);
      setStampKey((k) => k + 1);
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    } else {
      setLastPayload(null);
    }
  }

  function changeLang(next: Lang) {
    setLang(next);
    if (lastPayload) {
      // Re-check the same message so the verdict text, actions and tracker
      // come back in the new language.
      void postCheck(lastPayload, next);
    }
  }

  function onScreenshotPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isHeicFile(file)) {
      dispatch({ type: "fail", error: "errorHeic" });
      return;
    }
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      dispatch({ type: "fail", error: "errorImageType" });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      dispatch({ type: "fail", error: "errorImageTooBig" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void postCheck({ image: reader.result }, lang);
      } else {
        dispatch({ type: "fail", error: "errorVisionFailed" });
      }
    };
    reader.onerror = () => dispatch({ type: "fail", error: "errorVisionFailed" });
    reader.readAsDataURL(file);
  }

  return (
    <main>
      <header className="topbar">
        <Wordmark />
        <nav className="lang-switch" aria-label="Language">
          {LANGS.map((l, i) => (
            <span key={l} style={{ display: "inline-flex", alignItems: "center" }}>
              {i > 0 && <span className="lang-dot" aria-hidden="true">·</span>}
              <button
                type="button"
                aria-pressed={lang === l}
                onClick={() => changeLang(l)}
                lang={l}
              >
                {LANG_LABELS[l]}
              </button>
            </span>
          ))}
        </nav>
      </header>

      <h1 className="hero-headline">{ui.headline}</h1>

      <div className="home-layout">
        <div className="home-main">
      <fieldset className="mode-picker">
        <legend className="mode-legend">{ui.modeLabel}</legend>
        <div className="mode-buttons">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              className="mode-btn"
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setCallView("questions");
              }}
            >
              {ui[MODE_LABEL_KEYS[m]]}
            </button>
          ))}
        </div>
      </fieldset>

      {mode === "text" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void postCheck({ text, mode: "text" }, lang);
          }}
        >
          <label htmlFor="message" className="sr-only">
            {ui.messageLabel}
          </label>
          <div className="sheet paste-sheet">
            <textarea
              id="message"
              name="message"
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={ui.placeholder}
            />
          </div>
          {speechSupported && (
            <div className="mic-row">
              <MicButton
                lang={lang}
                controls="message"
                onFinal={(t) => setText((cur) => appendTranscript(cur, t))}
              />
              <VoiceNote lang={lang} />
            </div>
          )}

          <div className="form-row">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? ui.checking : ui.checkButton}
            </button>
          </div>

          <div className="chips">
            <span className="chips-label">{ui.examplesLabel}:</span>
            <button
              type="button"
              className="chip"
              onClick={() => setText(EXAMPLES.withdrawal)}
            >
              {ui.exampleWithdrawal}
            </button>
            <button type="button" className="chip" onClick={() => setText(EXAMPLES.toll)}>
              {ui.exampleToll}
            </button>
            <button type="button" className="chip" onClick={() => setText(EXAMPLES.bank)}>
              {ui.exampleBank}
            </button>
          </div>
        </form>
      )}

      {mode === "email" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void postCheck({ text: emailText, mode: "email", link: emailLink }, lang);
          }}
        >
          <label htmlFor="email-text" className="field-label">
            {ui.emailLabel}
          </label>
          <p className="field-hint" id="email-hint">
            {ui.emailHint}
          </p>
          <div className="sheet paste-sheet">
            <textarea
              id="email-text"
              name="email"
              rows={9}
              value={emailText}
              aria-describedby="email-hint"
              onChange={(e) => setEmailText(e.target.value)}
              placeholder={ui.emailPlaceholder}
            />
          </div>
          <label htmlFor="email-link" className="field-label field-label--small">
            {ui.emailLinkLabel} <span className="field-optional">({ui.optional})</span>
          </label>
          <input
            id="email-link"
            name="link"
            type="url"
            inputMode="url"
            className="text-input"
            value={emailLink}
            onChange={(e) => setEmailLink(e.target.value)}
            placeholder="https://"
          />
          <div className="form-row">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? ui.checking : ui.checkButton}
            </button>
          </div>
        </form>
      )}

      {mode === "screenshot" && (
        <div className="screenshot-panel">
          <p className="field-label">{ui.screenshotIntro}</p>
          <p className="screenshot-apps">{ui.screenshotApps}</p>
          <p className="field-hint">{ui.screenshotTip}</p>
          {hasKey ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={onScreenshotPicked}
              />
              <div className="form-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={loading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {loading ? ui.checking : ui.screenshotButton}
                </button>
              </div>
            </>
          ) : (
            <div className="form-row">
              <button
                type="button"
                className="btn btn-soon"
                aria-disabled="true"
                title={ui.screenshotSoon}
              >
                {ui.screenshotButton}
                <span className="soon-tag">({ui.screenshotSoon})</span>
              </button>
            </div>
          )}
        </div>
      )}

      {mode === "call" && callView === "listen" && (
        <ListenMode
          lang={lang}
          busy={loading}
          onCheck={(transcript, onlyUsFailed) =>
            void postCheck(
              { mode: "call_transcript", transcript, ...(onlyUsFailed ? { only_us_failed: true } : {}) },
              lang,
            )
          }
          onBack={() => setCallView("questions")}
        />
      )}

      {mode === "call" && callView === "questions" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void postCheck({ mode: "call", call: callAnswers }, lang);
          }}
        >
          {speechSupported && (
            <div className="listen-entry">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCallView("listen")}
              >
                {ui.listenButton}
              </button>
            </div>
          )}
          <p className="field-hint">{ui.callLiveCaptions}</p>
          <p className="field-hint">{ui.callIntro}</p>
          <div className="call-fields">
            {CALL_FIELDS.map((f) => (
              <div className="call-field" key={f}>
                <label htmlFor={`call-${f}`} className="field-label">
                  {ui[CALL_QUESTION_KEYS[f]]}
                </label>
                {f === "number" ? (
                  <input
                    id={`call-${f}`}
                    type="tel"
                    inputMode="tel"
                    className="text-input"
                    value={callAnswers[f] ?? ""}
                    onChange={(e) => setCallAnswers((a) => ({ ...a, [f]: e.target.value }))}
                  />
                ) : (
                  <>
                    <textarea
                      id={`call-${f}`}
                      className="call-textarea"
                      rows={f === "other" ? 4 : 2}
                      value={callAnswers[f] ?? ""}
                      onChange={(e) => setCallAnswers((a) => ({ ...a, [f]: e.target.value }))}
                    />
                    <MicButton
                      lang={lang}
                      controls={`call-${f}`}
                      onFinal={(t) =>
                        setCallAnswers((a) => ({ ...a, [f]: appendTranscript(a[f] ?? "", t) }))
                      }
                    />
                  </>
                )}
              </div>
            ))}
          </div>
          {speechSupported ? (
            <VoiceNote lang={lang} />
          ) : (
            <p className="field-hint">{ui.callDictationHint}</p>
          )}
          <p className="field-hint">{ui.callVoicemailHint}</p>
          <p className="field-hint">{ui.callIphoneRecording}</p>
          <div className="form-row">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? ui.checking : ui.checkButton}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
        </div>
        <ExampleCard lang={lang} />
      </div>

      <div ref={resultRef} aria-live="polite" aria-atomic="false">
        {result && checkedText !== null && (
          <ResultView
            result={result}
            lang={result.lang}
            messageText={checkedText}
            stampKey={stampKey}
            source={source ?? undefined}
          />
        )}
      </div>
    </main>
  );
}
