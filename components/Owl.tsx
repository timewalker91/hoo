/**
 * Hoo the owl — the agent (geometry copied from docs/design/mock-names-hoo.html,
 * option A): ink body with ear tufts, yellow eye discs, ink pupils with
 * white catchlights, amber beak and feet, belly chevrons.
 *
 * States (CSS/SVG transforms only; see .owl-- in globals.css):
 * - calm: blink every ~5 s plus an occasional pupil glance;
 * - listening: head tilts ~10°, pupils lean to the side;
 * - thinking: pupils look up-left with a slow tilt;
 * - speaking: a gentle bob;
 * - alert-yellow ("Be careful"): eye discs turn #F5B700, slight lean forward;
 * - alert-red (high risk / reported / Call Guard / failed only-us): ear tufts
 *   spike up, eye discs red with white rings and small pupils (wide-eyed),
 *   one quick puff.
 * prefers-reduced-motion: static and calm.
 */
export type OwlState = "calm" | "listening" | "thinking" | "speaking" | "alert-yellow" | "alert-red";

const BODY = "M34 62 L48 18 L76 46 H124 L152 18 L166 62 V150 a58 58 0 0 1 -58 58 H92 a58 58 0 0 1 -58 -58 Z";
const BODY_SPIKED = "M34 70 L40 4 L78 46 H122 L160 4 L166 70 V150 a58 58 0 0 1 -58 58 H92 a58 58 0 0 1 -58 -58 Z";

export function Owl({
  state = "calm",
  size = "lg",
  label,
}: {
  state?: OwlState;
  size?: "xl" | "lg" | "md" | "sm" | "xs";
  label: string;
}) {
  const red = state === "alert-red";
  const disc = red ? "#D3203A" : state === "alert-yellow" ? "#F5B700" : "#FFE14D";
  return (
    <div className={`owl owl--${state} owl--${size}`} role="img" aria-label={label}>
      <svg viewBox="0 0 200 214" aria-hidden="true" focusable="false">
        <g className="owl-body">
          <path className="owl-shape" d={red ? BODY_SPIKED : BODY} fill="#0B1220" />
          <g stroke="#1E2A45" strokeWidth="5" fill="none" strokeLinecap="round">
            <path d="M80 150 l10 8 l10 -8 l10 8 l10 -8" />
            <path d="M80 170 l10 8 l10 -8 l10 8 l10 -8" />
            <path d="M88 190 l12 8 l12 -8" />
          </g>
          {red ? (
            <g className="owl-eyes">
              <circle cx="72" cy="96" r="36" fill={disc} />
              <circle cx="128" cy="96" r="36" fill={disc} />
              <circle cx="72" cy="96" r="22" fill="#fff" />
              <circle cx="128" cy="96" r="22" fill="#fff" />
              <circle cx="72" cy="96" r="8" fill="#0B1220" />
              <circle cx="128" cy="96" r="8" fill="#0B1220" />
            </g>
          ) : (
            <g className="owl-eyes">
              <circle cx="72" cy="96" r="33" fill={disc} />
              <circle cx="128" cy="96" r="33" fill={disc} />
              <g className="owl-pupils">
                <circle cx="72" cy="98" r="15" fill="#0B1220" />
                <circle cx="128" cy="98" r="15" fill="#0B1220" />
                <circle cx="77" cy="92" r="4.5" fill="#fff" />
                <circle cx="133" cy="92" r="4.5" fill="#fff" />
              </g>
              <g className="owl-lids">
                <circle cx="72" cy="96" r="33.5" fill="#0B1220" />
                <circle cx="128" cy="96" r="33.5" fill="#0B1220" />
              </g>
            </g>
          )}
          <path d={red ? "M100 118 L90 134 H110 Z" : "M100 116 L91 130 H109 Z"} fill="#F5B700" />
          <rect x="74" y="204" width="18" height="10" rx="5" fill="#F5B700" />
          <rect x="108" y="204" width="18" height="10" rx="5" fill="#F5B700" />
        </g>
      </svg>
    </div>
  );
}

/** The small brand mark: a mini owl head (from the mock's wordmark). */
export function OwlMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true" focusable="false" className="owl-mark">
      <path d="M5 9 L8 3 L12 7 H18 L22 3 L25 9 V22 a8 8 0 0 1 -8 8 H13 a8 8 0 0 1 -8 -8 Z" fill="#0B1220" />
      <circle cx="11" cy="15" r="4.6" fill="#FFE14D" />
      <circle cx="19" cy="15" r="4.6" fill="#FFE14D" />
      <circle cx="11" cy="15" r="2" fill="#0B1220" />
      <circle cx="19" cy="15" r="2" fill="#0B1220" />
      <path d="M15 18 l-1.6 2.4 h3.2z" fill="#F5B700" />
    </svg>
  );
}
