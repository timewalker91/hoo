import { notFound } from "next/navigation";
import { Wordmark } from "../../../../components/Wordmark.tsx";
import { OnlyUsCard } from "../../../../components/OnlyUsCard.tsx";
import { Owl } from "../../../../components/Owl.tsx";
import { getDict, type UiKey } from "../../../../src/lib/i18n.ts";
import { scanTranscript, warningRanges, type LiveWarning } from "../../../../src/lib/live-listen.ts";
import { findQuoteRange } from "../../../../src/lib/highlight.ts";
import {
  buildModelNote,
  extractModelFindings,
  modelQuoteRanges,
  type ListenAiResponse,
} from "../../../../src/lib/live-ai.ts";

export const dynamic = "force-dynamic";

/**
 * Dev-only static fixture of "Listen to a call" mid-call, for screenshots:
 * the live flow needs a microphone, so this page renders the same markup and
 * classes as components/ListenMode.tsx with a made-up transcript (fictional
 * grandparent-style call). 404 in production. The real page never shows
 * fixture content.
 */
// A two-sided call as the browser would write it down (speaker turns with "—").
const TRANSCRIPT =
  "Hello Grandma, it's me. I'm at the police station and I need bail money. Don't tell Mom. \u2014 Which grandson? What did we bake last Thanksgiving? \u2014 Grandma, that's not important right now, please hurry. Read me the code they just sent to your phone.";

const DODGE_QUOTE = "that's not important right now, please hurry";

const MODEL: ListenAiResponse = {
  scam_type: "other",
  stage: "grandparent_scam",
  flags: [
    { quote: "I'm at the police station", why: "Claims to be in police custody" },
    { quote: "Don't tell Mom", why: "Asks to keep it secret" },
  ],
  claimed_identity: "family_or_friend",
  identity_quote: "it's me",
  dodged_question: true,
  dodge_quote: DODGE_QUOTE,
  model: "deepseek-v4p1-flash-1214-ultrafast",
  reading_ms: 900,
  total_ms: 920,
};

export default async function ListenPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ bare?: string }>;
}) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  const { bare } = await searchParams;
  const clean = bare === "1";
  const ui = getDict("en").ui;
  const warnings = scanTranscript(TRANSCRIPT, new Set<string>());
  const stops = warnings.filter((w) => w.level === "stop");
  const cautions = warnings.filter((w) => w.level === "caution");
  const findings = extractModelFindings(MODEL, TRANSCRIPT, "en");

  return (
    <main>
      {!clean && (
        <>
          <header className="topbar">
            <Wordmark />
            <span className="preview-label">/dev/preview/listen</span>
          </header>
          <p className="preview-note">
            Dev-only fixture of “Listen to a call” mid-call (made-up transcript). The live flow uses the
            microphone on a second device.
          </p>
        </>
      )}
      <section className="listen" aria-label={ui.listenTranscriptLabel}>
        <div className="listen-top">
          <p className="listen-told-badge" role="status">
            {ui.agentCallToldBadge}
          </p>
          <div className="listen-head">
            <Owl state={stops.length > 0 ? "alert-red" : cautions.length > 0 ? "alert-yellow" : "listening"} size="sm" label={ui.eyesLabel} />
            <p className="listen-status">
              <span className="mic-dot mic-dot--on" aria-hidden="true" /> {ui.listenListening}
            </p>
          </div>
        </div>

        <div className="listen-scroll">
          <div className="listen-alerts">
            <div aria-live="assertive">
              {stops.map((w) => (
                <p key={w.rule} className="live-banner live-banner--stop">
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
              {findings && (
                <p className="live-banner live-banner--caution live-banner--model">
                  {buildModelNote(findings, "en")}
                </p>
              )}
              {/* 10c: amber prompt when the model hears the caller dodge the question. */}
              <p className="live-banner live-banner--caution only-us-dodge">
                {ui.onlyUsDodge}: “{DODGE_QUOTE}”
              </p>
            </div>
          </div>

          <p className="listen-ai-status">
            {ui.liveAiStatus
              .replace("{ago}", "4")
              .replace("{sec}", "0.9")
              .replace("{model}", MODEL.model ?? "")}
          </p>

          <div className="only-us-slot">
            <OnlyUsCard lang="en" identity="family_or_friend" quote="it's me" interactive compact />
          </div>

          <div className="sheet listen-transcript" aria-label={ui.listenTranscriptLabel}>
            <p>
              <Highlighted text={TRANSCRIPT} warnings={warnings} findings={findings} dodgeQuote={DODGE_QUOTE} />
              <span className="listen-interim"> — hold on, someone is at the door</span>
            </p>
          </div>
        </div>

        <div className="listen-bottom">
          <div className="form-row">
            <button type="button" className="btn btn-primary">
              {ui.listenStopCheck}
            </button>
            <button type="button" className="btn btn-secondary">
              {ui.listenBack}
            </button>
          </div>
          <p className="field-hint mic-privacy">{ui.listenPrivacy}</p>
        </div>
      </section>
    </main>
  );
}

function Highlighted({
  text,
  warnings,
  findings,
  dodgeQuote,
}: {
  text: string;
  warnings: LiveWarning[];
  findings: ReturnType<typeof extractModelFindings>;
  dodgeQuote?: string;
}) {
  const code = warningRanges(text, warnings);
  const ranges: { start: number; end: number; level: string }[] = [...code];
  const dodge = dodgeQuote ? findQuoteRange(text, dodgeQuote) : null;
  if (dodge && !code.some((c) => dodge.start < c.end && c.start < dodge.end)) {
    ranges.push({ ...dodge, level: "caution" });
  }
  for (const r of modelQuoteRanges(text, findings)) {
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
