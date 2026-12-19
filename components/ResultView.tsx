"use client";

import { useEffect, useRef, useState } from "react";
import type { InputSource } from "../src/lib/client-check.ts";
import type { CheckResponse } from "../src/lib/check-flow.ts";
import { getDict, reasonText, type Lang } from "../src/lib/i18n.ts";
import type { VerdictRule } from "../src/lib/verdict.ts";
import { buildShareText } from "../src/lib/share.ts";
import { formatSeconds } from "../src/lib/format.ts";
import { Stamp } from "./Stamp.tsx";
import { AlarmVerdict } from "./AlarmLight.tsx";
import { NextStepsPanel } from "./NextStepsPanel.tsx";
import { AskFamily } from "./AskFamily.tsx";
import { OnlyUsCard } from "./OnlyUsCard.tsx";
import { alarmKindFor } from "../src/lib/alarm.ts";
import { MarkedMessage, type MarkNote } from "./MarkedMessage.tsx";
import { ScriptTracker } from "./ScriptTracker.tsx";
import { PaidHelpPanel } from "./PaidHelpPanel.tsx";
import { ActionText } from "./ActionText.tsx";

function statusLabel(lang: Lang, status: "flag" | "ok" | "unknown"): string {
  const ui = getDict(lang).ui;
  if (status === "flag") return ui.statusFlag;
  if (status === "ok") return ui.statusOk;
  return ui.statusUnknown;
}

export function ResultView({
  result,
  lang,
  messageText,
  stampKey,
  source,
}: {
  result: CheckResponse;
  lang: Lang;
  messageText: string;
  stampKey?: number;
  /** Which input this result came from; shown above the stamp. */
  source?: InputSource;
}) {
  const d = getDict(lang);
  const ui = d.ui;
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Red-pen notes: verified model quotes first, then deterministic pattern hits.
  const notes: MarkNote[] = [];
  const seen = new Set<string>();
  for (const f of result.verified_flags) {
    const k = f.quote.trim().toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    notes.push({ quote: f.quote, why: f.why });
  }
  for (const e of result.evidence) {
    if (!e.check.startsWith("pattern:") || !e.matched) continue;
    const k = e.matched.trim().toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const rule = e.check as VerdictRule;
    notes.push({ quote: e.matched, why: reasonText(lang, rule) });
  }

  const seconds = formatSeconds(result.timings.total_ms);
  const alarmKind = alarmKindFor(result.verdict.level);
  // 1–2 short reasons for the "Ask my family" summary.
  const familyReasons = result.verdict.reasons.map((r) => r.text).slice(0, 2);
  // "Add to Home Screen" hint, hidden when already running as an installed app.
  const [installed, setInstalled] = useState(true);
  useEffect(() => {
    setInstalled(
      window.matchMedia?.("(display-mode: standalone)").matches === true ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
  }, []);

  async function share() {
    const text = buildShareText({
      lang,
      level: result.verdict.level,
      quotes: result.verified_flags.map((f) => f.quote),
      actions: result.actions,
    });
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      // User cancelled the share sheet, or clipboard was blocked: no state change.
    }
  }

  return (
    <article className="result" aria-label={result.verdict.title}>
      {source && (
        <p className="result-source">
          <span className="result-source-label">{ui.sourceLabel}:</span>{" "}
          {source === "screenshot"
            ? ui.sourceScreenshot
            : source === "email"
              ? ui.sourceEmail
              : source === "call"
                ? ui.sourceCall
                : source === "live_call"
                  ? ui.sourceLiveCall
                  : ui.sourceText}
        </p>
      )}
      {result.email?.from_domain && (
        <div className="sent-from">
          <p className="sent-from-line">
            <span className="sent-from-label">{ui.sentFrom}:</span>{" "}
            <strong className="sent-from-domain">{result.email.from_domain}</strong>
          </p>
          {result.email.from_address && (
            <p className="sent-from-address">
              {result.email.from_name ? `${result.email.from_name} · ` : ""}
              {result.email.from_address}
            </p>
          )}
          {result.email.reply_to_domain &&
            result.email.reply_to_domain !== result.email.from_domain && (
              <p className="sent-from-address">
                {ui.replyGoesTo}: {result.email.reply_to_address}
              </p>
            )}
        </div>
      )}
      {/* a. Arrival: the red / amber "!" alarm for reported, high risk and
          be careful; the plain stamp for no scam signs. Re-keyed on each new
          result so the alarm plays again. */}
      {alarmKind ? (
        <AlarmVerdict key={stampKey} kind={alarmKind} title={result.verdict.title} />
      ) : (
        <Stamp level={result.verdict.level} title={result.verdict.title} stampKey={stampKey} />
      )}

      {/* b. One plain sentence explaining the verdict */}
      <p className="verdict-explanation">{result.verdict.explanation}</p>

      {result.verdict.partial && (
        <p className="partial-note" role="note">
          {ui.partialNote}
        </p>
      )}

      {/* "Before you reply or pay": directly under a "Be careful" verdict. */}
      {result.verdict.level === "careful" && (
        <NextStepsPanel
          lang={lang}
          resultTitle={result.verdict.title}
          reasons={familyReasons}
          messageText={messageText}
          claimedIdentity={result.claimed_identity}
          identityQuote={result.identity_quote}
        />
      )}

      {/* c. The marked-up message */}
      <MarkedMessage
        text={messageText}
        notes={notes}
        heading={ui.markedHeading}
        notesLabel={ui.notesLabel}
        noFlagsText={ui.noFlags}
      />

      {/* d. Where this script goes next */}
      {result.tracker && (
        <ScriptTracker
          tracker={result.tracker}
          heading={ui.trackerHeading}
          currentLabel={d.tracker.current}
          nextPrefix={ui.trackerNextPrefix}
        />
      )}

      {/* e. What to do now */}
      <section className="section" aria-labelledby="actions-heading">
        <h2 id="actions-heading" className="section-heading">
          {ui.actionsHeading}
        </h2>
        <ol className="actions">
          {result.actions.map((a, i) => (
            <li key={i} className="action">
              <span className="action-num" aria-hidden="true">
                {i + 1}
              </span>
              <span className="action-text">
                <ActionText text={a} />
              </span>
            </li>
          ))}
        </ol>
        {result.verdict.level !== "no_signs" && <PaidHelpPanel lang={lang} />}
      </section>

      {/* "Before you reply or pay": under the actions on "High risk". */}
      {result.verdict.level === "high_risk" && (
        <NextStepsPanel
          lang={lang}
          resultTitle={result.verdict.title}
          reasons={familyReasons}
          messageText={messageText}
          claimedIdentity={result.claimed_identity}
          identityQuote={result.identity_quote}
        />
      )}

      {/* Reported scam: the "Ask my family" button under the actions too. */}
      {result.verdict.level === "reported" && (
        <section className="section ask-family-section" aria-label={ui.askFamily}>
          <AskFamily
            lang={lang}
            resultTitle={result.verdict.title}
            reasons={familyReasons}
            messageText={messageText}
          />
          {/* 10c: who the message claims to be from → the "only the real one
              would know" card (question + call-back advice, no buttons). */}
          {result.claimed_identity !== "none" && (
            <OnlyUsCard lang={lang} identity={result.claimed_identity} quote={result.identity_quote} />
          )}
        </section>
      )}

      {/* f. What we checked */}
      <section className="section" aria-labelledby="evidence-heading">
        <h2 id="evidence-heading" className="section-heading">
          {ui.evidenceHeading}
        </h2>
        {result.evidence.length === 0 ? (
          <p className="notes-empty">{ui.noFlags}</p>
        ) : (
          <ul className="evidence">
            {result.evidence.map((e, i) => {
              const isPattern = e.check.startsWith("pattern:");
              const detail = isPattern && e.matched
                ? `“${e.matched}” — ${reasonText(lang, e.check as VerdictRule)}`
                : e.detail;
              return (
                <li key={i} className={`ev ev--${e.status}`}>
                  <span className="ev-status">{statusLabel(lang, e.status)}</span>
                  <span className="ev-detail">{detail}</span>
                  <span className="ev-source">{e.source}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* h. Send to family */}
      <div className="share-row">
        <button type="button" className="btn btn-secondary" onClick={share}>
          {ui.shareButton}
        </button>
        <span className="copied" role="status" aria-live="polite">
          {copied ? ui.copied : ""}
        </span>
      </div>

      {/* g. Quiet footer line — the model line only when the model answered */}
      <p className="result-footer">
        {(result.verdict.partial ? ui.footerPartial : ui.footer)
          .replace("{seconds}", seconds)
          .replace("{model}", result.models?.reading || ui.modelUnknown)}
      </p>
      {!installed && <p className="install-hint">{ui.installHint}</p>}
    </article>
  );
}
