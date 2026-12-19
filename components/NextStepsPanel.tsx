import { getDict, type Lang } from "../src/lib/i18n.ts";
import { ActionText } from "./ActionText.tsx";
import { AskFamily } from "./AskFamily.tsx";
import { OnlyUsCard } from "./OnlyUsCard.tsx";
import type { ClaimedIdentity } from "../src/lib/schema.ts";

/**
 * "Before you reply or pay": the next-step panel. Shown directly under the
 * verdict on "Be careful" results and under the actions on "High risk".
 * 1. Ask my family (big button), 2. call the company or agency yourself,
 * 3. free help: AARP Fraud Watch Network Helpline.
 */
export function NextStepsPanel({
  lang,
  resultTitle,
  reasons,
  messageText,
  claimedIdentity,
  identityQuote,
}: {
  lang: Lang;
  resultTitle: string;
  /** 1–2 short reasons go into the "Ask my family" summary. */
  reasons: string[];
  messageText?: string;
  /**
   * 10c: when the message claims to be someone, the "Ask something only the
   * real one would know" card replaces the generic "call the company
   * yourself" line.
   */
  claimedIdentity: ClaimedIdentity;
  identityQuote?: string | null;
}) {
  const ui = getDict(lang).ui;
  return (
    <section className="next-steps" aria-labelledby="next-steps-heading">
      <h2 id="next-steps-heading" className="next-steps-heading">
        {ui.nextStepsHeading}
      </h2>
      <ol className="next-steps-list">
        <li className="next-step next-step--family">
          <AskFamily
            lang={lang}
            resultTitle={resultTitle}
            reasons={reasons}
            messageText={messageText}
            big
          />
        </li>
        <li className="next-step">
          {claimedIdentity !== "none" ? (
            <OnlyUsCard lang={lang} identity={claimedIdentity} quote={identityQuote} compact />
          ) : (
            <span className="next-step-text">
              <ActionText text={ui.nextStepsCall} />
            </span>
          )}
        </li>
        <li className="next-step">
          <span className="next-step-text">
            <ActionText text={ui.nextStepsHelp} />
          </span>
        </li>
      </ol>
    </section>
  );
}
