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
import { ResultView } from "./ResultView.tsx";
import { MicButton, useSpeechSupported, VoiceNote } from "./MicButton.tsx";
import { ListenMode } from "./ListenMode.tsx";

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

/**
 * Module 1, "Show us what you got": one box for every kind of message, with
 * a small tools row (screenshot, speak, I'm on a call right now) and a quiet
 * "Checking as:" line that auto-detects email and can be overridden.
 */
export function HomeClient({ hasKey }: { hasKey: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const [text, setText] = useState("");
  const [kindState, setKindState] = useState<KindState>(INITIAL_KIND);
  const [imageChecked, setImageChecked] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [check, dispatch] = useReducer(checkReducer, INITIAL_CHECK_STATE);
  const { loading, result, checkedText, source } = check;
  const error = check.error ? getDict(lang).ui[check.error] : null;
  const [lastPayload, setLastPayload] = useState<CheckPayload | null>(null);
  const [stampKey, setStampKey] = useState(0);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechSupported = useSpeechSupported();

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
      setText(shared.text);
      setKindState(kindOnTextChange(INITIAL_KIND, shared.text));
      void postCheck({ text: shared.text, mode: "text" }, lang);
    } else if (shared.kind === "image") {
      setImageChecked(true);
      void postCheck({ image: shared.dataUrl }, lang);
    } else if (shared.kind === "error") {
      dispatch({ type: "fail", error: shared.error });
    }
    // Run once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Each new check clears the previous result first (see checkReducer), so a
  // failed screenshot can never leave an older text result on screen.
  async function postCheck(payload: CheckPayload, langToCheck: Lang) {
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
      payload = { ...payload, text: trimmed };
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

  function handleImageFile(file: File) {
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
    setInCall(false);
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

  const placeholder = kindState.kind === "call" ? ui.callPlaceholder : ui.placeholder;

  return (
    <main>
      <header className="topbar">
        <Wordmark />
        <nav className="lang-switch" aria-label="Language">
          {LANGS.map((l, i) => (
            <span key={l} style={{ display: "inline-flex", alignItems: "center" }}>
              {i > 0 && (
                <span className="lang-dot" aria-hidden="true">
                  ·
                </span>
              )}
              <button type="button" aria-pressed={lang === l} onClick={() => changeLang(l)} lang={l}>
                {LANG_LABELS[l]}
              </button>
            </span>
          ))}
        </nav>
      </header>

      <h1 className="hero-headline">{ui.headline}</h1>

      {inCall ? (
        <ListenMode lang={lang} busy={loading} onCheck={onCallCheck} onBack={() => setInCall(false)} />
      ) : (
        <form
          className="compose"
          onSubmit={(e) => {
            e.preventDefault();
            const payload: CheckPayload =
              kindState.kind === "call" ? { text, mode: "call" } : { text, mode: kindState.kind };
            void postCheck(payload, lang);
          }}
        >
          <label htmlFor="message" className="sr-only">
            {ui.messageLabel}
          </label>
          <div
            className="sheet paste-sheet compose-sheet"
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
          >
            <textarea
              id="message"
              name="message"
              rows={5}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onPaste={onPaste}
              placeholder={placeholder}
            />
            <div className="compose-tools">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={onScreenshotPicked}
              />
              {hasKey ? (
                <button
                  type="button"
                  className="tool-btn"
                  disabled={loading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {ui.screenshotButton}
                </button>
              ) : (
                <button
                  type="button"
                  className="tool-btn tool-btn--soon"
                  aria-disabled="true"
                  title={ui.screenshotSoon}
                >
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
              {speechSupported && (
                <button type="button" className="tool-btn" onClick={() => setInCall(true)}>
                  {ui.toolCall}
                </button>
              )}
            </div>
          </div>

          {/* Quiet, editable: what kind of message the box is being checked as. */}
          <p className="kind-line">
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

          {speechSupported && <VoiceNote lang={lang} />}

          <div className="form-row">
            <button type="submit" className="btn btn-primary btn-check" disabled={loading}>
              {loading ? ui.checking : ui.checkButton}
            </button>
          </div>

          <p className="try-example">
            <button type="button" className="link-btn" onClick={fillExample}>
              {ui.examplesLabel}
            </button>
          </p>
        </form>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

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
