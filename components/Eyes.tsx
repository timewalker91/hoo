/**
 * The agent: a second pair of eyes. Two rounded shapes with a small glint,
 * no glowing orb. States, all CSS (see .eyes-- in globals.css):
 * - idle: a slow blink every few seconds;
 * - listening: eyes widen and the glints drift side to side, following;
 * - thinking: the glints look up and aside;
 * - speaking: a gentle bounce;
 * - alert-red / alert-yellow: the eyes take the alarm colour.
 * prefers-reduced-motion: no animation (static eyes).
 */
export type EyesState = "idle" | "listening" | "thinking" | "speaking" | "alert-red" | "alert-yellow";

export function Eyes({
  state = "idle",
  size = "lg",
  label,
}: {
  state?: EyesState;
  size?: "lg" | "md" | "sm";
  label: string;
}) {
  return (
    <div className={`eyes eyes--${state} eyes--${size}`} role="img" aria-label={label}>
      <svg viewBox="0 0 160 96" aria-hidden="true" focusable="false">
        <g className="eyes-bob">
          <g className="eye eye--left">
            <rect className="eye-shape" x="22" y="12" width="46" height="72" rx="23" />
            <circle className="eye-glint" cx="52" cy="34" r="7" />
          </g>
          <g className="eye eye--right">
            <rect className="eye-shape" x="92" y="12" width="46" height="72" rx="23" />
            <circle className="eye-glint" cx="122" cy="34" r="7" />
          </g>
        </g>
      </svg>
    </div>
  );
}
