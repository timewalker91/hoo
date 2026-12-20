import type { AlarmKind } from "../src/lib/alarm.ts";
import { Owl } from "./Owl.tsx";

/**
 * The alarm for "High risk" / "Reported scam" (red) and "Be careful" (bright
 * yellow, road-sign style with an ink "!"). When the result appears a huge
 * "!" (about 76% of the shorter screen side) fills the screen over a
 * full-viewport colour wash, pulses three times with a soft rise and fall,
 * then shrinks up into a badge beside the verdict word. The result stays
 * readable underneath (everything ignores clicks). No sound.
 *
 * Safety: one pulse every 1.4 s (0.71 per second, well under 1 per second);
 * the mark never drops to black or to zero size; three pulses then it
 * settles; with prefers-reduced-motion there is no splash and no animation
 * at all — just the static badge and verdict word.
 */
export function AlarmVerdict({ kind, title }: { kind: AlarmKind; title: string }) {
  return (
    <div className={`alarm-head alarm-head--${kind}`}>
      {/* Full-viewport wash behind the "!": an edge glow plus a light tint
          over the page, pulsing with the same timing and fading out with
          the splash. */}
      <div className="alarm-wash" aria-hidden="true">
        <div className="alarm-wash-glow" />
      </div>
      <div className="alarm-splash" aria-hidden="true">
        <span className="alarm-splash-mark">
          {/* Hoo, wide-eyed, with the "!" on its chest. */}
          <span className="alarm-splash-owl">
            <Owl state={kind === "alarm" ? "alert-red" : "alert-yellow"} size="md" label="" />
          </span>
          <span className="alarm-splash-bang">!</span>
        </span>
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
