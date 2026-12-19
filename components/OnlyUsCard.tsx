import type { Lang } from "../src/lib/i18n.ts";
import { onlyUsCardFor, type OnlyUsAnswer } from "../src/lib/only-us.ts";
import type { ClaimedIdentity } from "../src/lib/schema.ts";

/**
 * "Ask something only the real one would know": one card, one concept, used
 * on results (question + call-back advice, no buttons) and in Listen mode
 * (with the two answer buttons). Highlighter title, red-pen question mark.
 */
export function OnlyUsCard({
  lang,
  identity,
  interactive,
  onAnswer,
  compact,
}: {
  lang: Lang;
  identity: ClaimedIdentity;
  /** Show the [yes] / [no] buttons (Listen mode only). */
  interactive?: boolean;
  onAnswer?: (answer: OnlyUsAnswer) => void;
  compact?: boolean;
}) {
  const card = onlyUsCardFor(lang, identity);
  if (!card) return null;
  return (
    <aside
      className={`only-us${compact ? " only-us--compact" : ""}${card.kind === "official" ? " only-us--official" : ""}`}
      aria-label={card.title}
    >
      <span className="only-us-mark" aria-hidden="true">
        ?
      </span>
      <div className="only-us-body">
        <h3 className="only-us-title">{card.title}</h3>
        <p className="only-us-text">{card.body}</p>
        {interactive && card.yesLabel && card.noLabel && (
          <div className="only-us-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onAnswer?.("yes")}
            >
              {card.yesLabel}
            </button>
            <button
              type="button"
              className="btn btn-secondary only-us-no"
              onClick={() => onAnswer?.("no")}
            >
              {card.noLabel}
            </button>
          </div>
        )}
        <p className="only-us-small">{card.small}</p>
      </div>
    </aside>
  );
}
