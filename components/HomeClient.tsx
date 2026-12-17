"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, getDict, type Lang } from "../src/lib/i18n.ts";
import type { CheckResponse } from "../src/lib/check-flow.ts";
import { ResultView } from "./ResultView.tsx";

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

type Payload = { text: string } | { image: string };

export function HomeClient({ hasKey }: { hasKey: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<Payload | null>(null);
  const [stampKey, setStampKey] = useState(0);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const ui = getDict(lang).ui;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  async function postCheck(payload: Payload, langToCheck: Lang) {
    const dict = getDict(langToCheck).ui;
    if ("text" in payload) {
      const trimmed = payload.text.trim();
      if (!trimmed) {
        setError(dict.errorEmpty);
        return;
      }
      if (trimmed.length > MAX_TEXT_LENGTH) {
        setError(dict.errorTooLong);
        return;
      }
      payload = { text: trimmed };
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, lang: langToCheck }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        if (res.status === 413) setError(dict.errorImageTooBig);
        else if ("image" in payload && (res.status === 400 || res.status === 502 || res.status === 503))
          setError(res.status === 400 ? dict.errorImageType : dict.errorVisionFailed);
        else if (res.status === 400) setError(dict.errorTooLong);
        else setError(dict.errorGeneric);
        return;
      }
      const response = data as CheckResponse;
      setResult(response);
      setLastPayload(payload);
      setCheckedText("image" in payload ? (response.transcribed_text ?? "") : payload.text);
      setStampKey((k) => k + 1);
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    } catch {
      setError(dict.errorGeneric);
    } finally {
      setLoading(false);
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
    const dict = getDict(lang).ui;
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setError(dict.errorImageType);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(dict.errorImageTooBig);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void postCheck({ image: reader.result }, lang);
      } else {
        setError(dict.errorVisionFailed);
      }
    };
    reader.onerror = () => setError(dict.errorVisionFailed);
    reader.readAsDataURL(file);
  }

  return (
    <main>
      <header className="topbar">
        <span className="wordmark">Second Look</span>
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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void postCheck({ text }, lang);
        }}
      >
        <label htmlFor="message" className="sr-only">
          {ui.messageLabel}
        </label>
        <div className="sheet paste-sheet">
          <textarea
            id="message"
            name="message"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={ui.placeholder}
          />
        </div>

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? ui.checking : ui.checkButton}
          </button>
          {hasKey ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={onScreenshotPicked}
              />
              <button
                type="button"
                className="btn btn-secondary"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
              >
                {ui.screenshotButton}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-soon"
              aria-disabled="true"
              title={ui.screenshotSoon}
            >
              {ui.screenshotButton}
              <span className="soon-tag">({ui.screenshotSoon})</span>
            </button>
          )}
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
          />
        )}
      </div>
    </main>
  );
}
