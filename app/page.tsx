"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, getDict, type Lang } from "../src/lib/i18n.ts";
import type { CheckResponse } from "../src/lib/check-flow.ts";
import { ResultView } from "../components/ResultView.tsx";

const MAX_TEXT_LENGTH = 8000;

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

export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const [stampKey, setStampKey] = useState(0);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const ui = getDict(lang).ui;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  async function runCheck(textToCheck: string, langToCheck: Lang) {
    const trimmed = textToCheck.trim();
    const dict = getDict(langToCheck).ui;
    if (!trimmed) {
      setError(dict.errorEmpty);
      return;
    }
    if (trimmed.length > MAX_TEXT_LENGTH) {
      setError(dict.errorTooLong);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, lang: langToCheck }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(res.status === 400 ? dict.errorTooLong : dict.errorGeneric);
        return;
      }
      setResult(data as CheckResponse);
      setCheckedText(trimmed);
      setStampKey((k) => k + 1);
      // Let the result land in view, then move focus for screen readers.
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
    if (checkedText) {
      // Re-check the same message so the verdict text, actions and tracker
      // come back in the new language.
      void runCheck(checkedText, next);
    }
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
          void runCheck(text, lang);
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
