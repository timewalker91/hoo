"use client";

import { useEffect, useState } from "react";
import type { InputSource } from "../src/lib/client-check.ts";
import type { CheckResponse } from "../src/lib/check-flow.ts";
import { getDict, reasonText, type Lang } from "../src/lib/i18n.ts";
import type { VerdictRule } from "../src/lib/verdict.ts";
import { formatSeconds } from "../src/lib/format.ts";
import { Stamp } from "./Stamp.tsx";
import { Owl } from "./Owl.tsx";
import { AlarmVerdict } from "./AlarmLight.tsx";
import { AskFamily } from "./AskFamily.tsx";
import { OnlyUsCard } from "./OnlyUsCard.tsx";
import { alarmKindFor } from "../src/lib/alarm.ts";
import { planSteps } from "../src/lib/result-steps.ts";
import { MarkedMessage, type MarkNote } from "./MarkedMessage.tsx";
import { ScriptTracker } from "./ScriptTracker.tsx";
import { PaidHelpPanel } from "./PaidHelpPanel.tsx";
import { ActionText } from "./ActionText.tsx";
import { SpeakerIcon } from "./Icons.tsx";
import { speakLine, verdictSpeech } from "../src/lib/speak.ts";

function statusLabel(lang: Lang, status: "flag" | "ok" | "unknown"): string {
  const ui = getDict(lang).ui;
  if (status === "flag") return ui.statusFlag;
  if (status === "ok") return ui.statusOk;
  return ui.statusUnknown;
}

/**
 * Module 2, the result (11b). Visible by default, in this order:
 * 1. the verdict (full-screen alarm, badge, verdict word, one sentence);
 * 2. "What to do now": at most 3 steps, plus the big [Ask my family] button;
 * 3. "Why": the marked-up message with highlights and red-pen notes.
 * Everything else is folded under one "More details" disclosure: the script
 * tracker, "Already paid or shared something?", the evidence list with
 * sources, the remaining action lines (report links, AARP helpline), the
 * footer.
 */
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
  /** Which input this result came from (shown under More details). */
  source?: InputSource;
}) {
  const d = getDict(lang);
  const ui = d.ui;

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
  const isCall = result.mode === "call" || result.mode === "call_transcript";
  const { steps, more } = planSteps({
    lang,
    level: result.verdict.level,
    actions: result.actions,
    claimedIdentity: result.claimed_identity,
    identityQuote: result.identity_quote,
    isCall,
  });
  // "Add to Home Screen" hint, hidden when already running as an installed app.
  const [installed, setInstalled] = useState(true);
  useEffect(() => {
    setInstalled(
      window.matchMedia?.("(display-mode: standalone)").matches === true ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
  }, []);

  const sourceText =
    source === "screenshot"
      ? ui.sourceScreenshot
      : source === "email"
        ? ui.sourceEmail
        : source === "call"
          ? ui.sourceCall
          : source === "live_call"
            ? ui.sourceLiveCall
            : ui.sourceText;

  return (
    <article className="result" aria-label={result.verdict.title}>
      {/* 1. The verdict card: the full-screen alarm plays first (red / yellow),
          then the badge, the verdict word and ONE plain sentence. */}
      <div className={`verdict-card verdict-card--${result.verdict.level}`}>
        {alarmKind ? (
          <AlarmVerdict key={stampKey} kind={alarmKind} title={result.verdict.title} />
        ) : (
          <Stamp level={result.verdict.level} title={result.verdict.title} stampKey={stampKey} />
        )}
        <p className="verdict-explanation">{result.verdict.explanation}</p>
        {/* 12h: Hoo never speaks on its own — one tap reads the verdict, the
            sentence and step 1 out loud. */}
        <button
          type="button"
          className="read-aloud read-aloud--result"
          onClick={() => speakLine(verdictSpeech(result, lang), lang)}
        >
          <SpeakerIcon />
          {ui.readAloud}
        </button>
        {/* Hoo in its state, small, in the result header. */}
        <span className="verdict-owl">
          <Owl
            state={alarmKind === "alarm" ? "alert-red" : alarmKind === "warn" ? "alert-yellow" : "calm"}
            size="sm"
            label={ui.eyesLabel}
          />
        </span>
      </div>
      {result.verdict.partial && (
        <p className="partial-note" role="note">
          {ui.partialNote}
        </p>
      )}

      <div className="result-grid">

      {/* 2. What to do now: at most 3 steps + the big Ask my family button. */}
      {result.verdict.level !== "no_signs" && (
        <section className="section steps-section result-card" aria-labelledby="actions-heading">
          <h2 id="actions-heading" className="section-heading">
            {ui.actionsHeading}
          </h2>
          <ol className="actions">
            {steps.map((s, i) => (
              <li key={i} className={s.kind === "onlyUs" ? "action action--card" : "action"}>
                <span className="action-num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="action-text">
                  {s.kind === "onlyUs" ? (
                    <OnlyUsCard lang={lang} identity={s.identity} quote={s.quote} compact />
                  ) : (
                    <ActionText text={s.text} />
                  )}
                </span>
              </li>
            ))}
          </ol>
          <div className="steps-family">
            <AskFamily
              lang={lang}
              resultTitle={result.verdict.title}
              reasons={familyReasons}
              messageText={messageText}
              big
            />
          </div>
        </section>
      )}

      {/* 3. Why: the marked-up message with highlights and numbered red-pen notes. */}
      <div className="why result-card">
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
        <MarkedMessage
          text={messageText}
          notes={notes}
          heading={ui.whyHeading}
          notesLabel={ui.notesLabel}
          noFlagsText={ui.noFlags}
        />
      </div>

      </div>

      {/* Everything else, under one collapsed disclosure. */}
      <details className="more-details">
        <summary className="more-details-summary">
          <span className="more-details-title">{ui.moreDetails}</span>
          <span className="more-details-sub">{ui.moreDetailsSub}</span>
        </summary>
        <div className="more-details-body">
          {source && (
            <p className="result-source">
              <span className="result-source-label">{ui.sourceLabel}:</span> {sourceText}
            </p>
          )}

          {more.length > 0 && (
            <section className="section more-to-do" aria-label={ui.moreToDo}>
              <h3 className="more-heading">{ui.moreToDo}</h3>
              <ul className="more-actions">
                {more.map((a, i) => (
                  <li key={i}>
                    <ActionText text={a} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {result.tracker && (
            <ScriptTracker
              tracker={result.tracker}
              heading={ui.trackerHeading}
              currentLabel={d.tracker.current}
              nextPrefix={ui.trackerNextPrefix}
            />
          )}

          {result.verdict.level !== "no_signs" && <PaidHelpPanel lang={lang} />}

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
                  const detail =
                    isPattern && e.matched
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

          <p className="result-footer">
            {(result.verdict.partial ? ui.footerPartial : ui.footer)
              .replace("{seconds}", seconds)
              .replace("{model}", result.models?.reading || ui.modelUnknown)}
          </p>
        </div>
      </details>
      {!installed && <p className="install-hint">{ui.installHint}</p>}
    </article>
  );
}
