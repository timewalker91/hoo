import type { Lang } from "../src/lib/i18n.ts";
import { PAID_HELP_SOURCE_URL, PAID_METHODS, paidHelp } from "../src/lib/paid-help.ts";
import { ActionText } from "./ActionText.tsx";

/** Collapsed "Already paid or shared something?" steps by method (FTC). */
export function PaidHelpPanel({ lang }: { lang: Lang }) {
  const h = paidHelp(lang);
  return (
    <details className="paid-help">
      <summary className="paid-help-summary">{h.heading}</summary>
      <p className="paid-help-intro">{h.intro}</p>
      {PAID_METHODS.map((m) => (
        <details key={m} className="paid-method">
          <summary>{h.methods[m].label}</summary>
          <ol className="paid-steps">
            {h.methods[m].steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </details>
      ))}
      <p className="paid-help-report">
        <ActionText text={h.report} />
      </p>
      <p className="paid-help-source">
        <a href={PAID_HELP_SOURCE_URL} target="_blank" rel="noopener noreferrer">
          {h.sourceLabel}
        </a>
      </p>
    </details>
  );
}
