import type { AlarmKind } from "../src/lib/alarm.ts";

/**
 * The alarm for "High risk" / "Reported scam" (red) and "Be careful" (amber).
 * When the result appears a huge "!" fills the screen, pulses three times
 * with a soft rise and fall, then shrinks up into a badge beside the verdict
 * word. The result stays readable underneath (the splash ignores clicks).
 * No sound.
 *
 * Safety: one pulse every 1.4 s (0.71 per second, well under 1 per second);
 * the mark never drops to black or to zero size; three pulses then it
 * settles; with prefers-reduced-motion there is no splash and no animation
 * at all — just the static badge and verdict word.
 */
export function AlarmVerdict({ kind, title }: { kind: AlarmKind; title: string }) {
  return (
    <div className={`alarm-head alarm-head--${kind}`}>
      <div className="alarm-splash" aria-hidden="true">
        <span className="alarm-splash-mark">!</span>
      </div>
      <div className="verdict-head">
        <span className="alarm-badge" aria-hidden="true">
          !
        </span>
        <span className="verdict-word">{title}</span>
      </div>
    </div>
  );
}
