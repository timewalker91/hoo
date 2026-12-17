import type { VerdictLevel } from "../src/lib/verdict.ts";

/**
 * The verdict stamp: stencil caps inside a double-ruled border, pressed on
 * like an ink stamp (rotated, slightly noisy ink). One "thunk" on arrival.
 */
export function Stamp({
  level,
  title,
  stampKey,
}: {
  level: VerdictLevel;
  title: string;
  stampKey?: number;
}) {
  return (
    <div className="stamp-wrap">
      <div
        key={stampKey}
        className={`stamp stamp--${level}`}
        role="img"
        aria-label={title}
      >
        <span className="stamp-text">{title}</span>
      </div>
    </div>
  );
}
