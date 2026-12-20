"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, type Lang } from "../src/lib/i18n.ts";
import {
  CALL_GUARD_REASONS,
  GUARD_LABEL_KEYS,
  GUARD_WHY_KEYS,
  toggleGuardReason,
  type CallGuardReason,
} from "../src/lib/call-guard.ts";
import type { OnlyUsAnswer } from "../src/lib/only-us.ts";
import { alarmVibrate } from "../src/lib/vibrate.ts";
import { AlarmVerdict } from "./AlarmLight.tsx";
import { OnlyUsCard } from "./OnlyUsCard.tsx";
import { Owl } from "./Owl.tsx";
import { BackIcon } from "./Icons.tsx";

/**
 * Call Guard (12d): for when the call is on this same phone and the mic is
 * busy. "What are they asking for?" Any tap shows the full-screen red alarm
 * at once ("Hang up now" + one line of why per choice + "Call them back on a
 * number you trust"). The big "What are they asking for?" buttons come
 * FIRST; the generic only-us card sits below them (12h). [I hung up] sends
 * the taps as code-side evidence to /api/check.
 */
export function CallGuard({
  lang,
  busy,
  intro,
  onHungUp,
  onBack,
}: {
  lang: Lang;
  busy: boolean;
  /** Shown above the title, e.g. "Looks like your phone is on a call…". */
  intro?: string;
  onHungUp: (reasons: CallGuardReason[], onlyUsFailed: boolean) => void;
  /** Leave Call Guard (back home). */
  onBack?: () => void;
}) {
  const ui = getDict(lang).ui;
  const [selected, setSelected] = useState<CallGuardReason[]>([]);
  const [answer, setAnswer] = useState<OnlyUsAnswer | null>(null);
  const red = selected.length > 0 || answer === "no";
  const [alarmKey, setAlarmKey] = useState(0);
  const wasRed = useRef(false);

  useEffect(() => {
    if (red && !wasRed.current) {
      setAlarmKey((k) => k + 1);
      alarmVibrate();
    }
    wasRed.current = red;
  }, [red]);

  return (
    <section className="guard" aria-labelledby="guard-title">
      <div className="guard-scroll">
        {onBack && (
          <button type="button" className="back-pill guard-back" onClick={onBack}>
            <BackIcon /> {ui.backHome}
          </button>
        )}
        {red ? (
        <div className="guard-alarm" role="alert">
          <AlarmVerdict key={alarmKey} kind="alarm" title={ui.guardHangUp} />
          <ul className="guard-why">
            {selected.map((r) => (
              <li key={r}>{ui[GUARD_WHY_KEYS[r]]}</li>
            ))}
            {answer === "no" && <li>{ui.onlyUsFailedBanner}</li>}
          </ul>
          <p className="guard-callback">{ui.guardCallBack}</p>
        </div>
      ) : (
        <div className="guard-head">
          <Owl state="alert-yellow" size="sm" label={ui.eyesLabel} />
          {intro && <p className="guard-intro-lead">{intro}</p>}
        </div>
      )}

      <h1 id="guard-title" className="guard-title">
        {ui.guardTitle}
      </h1>
      <p className="guard-intro">{ui.guardIntro}</p>
      <div className="guard-buttons">
        {CALL_GUARD_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            className="guard-btn"
            aria-pressed={selected.includes(r)}
            onClick={() => setSelected((s) => toggleGuardReason(s, r))}
          >
            {ui[GUARD_LABEL_KEYS[r]]}
          </button>
        ))}
      </div>
      <OnlyUsCard
        lang={lang}
        identity="family_or_friend"
        interactive={answer === null}
        onAnswer={setAnswer}
        compact
      />
        {answer === "yes" && (
          <p className="only-us-good" role="status">
            {ui.onlyUsGoodNote}
          </p>
        )}
      </div>

      <div className="guard-bottom">
        <button
          type="button"
          className="pill pill--ink guard-hungup"
          disabled={busy}
          onClick={() => onHungUp(selected, answer === "no")}
        >
          {busy ? ui.checking : ui.guardHungUp}
        </button>
      </div>
    </section>
  );
}
