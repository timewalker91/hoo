"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, type Lang } from "../src/lib/i18n.ts";
import {
  buildAskFamilySummary,
  smsHref,
  whatsappHref,
  withOriginalMessage,
} from "../src/lib/ask-family.ts";

/**
 * "Ask my family": send a short summary (result + 1–2 warning signs + "Can
 * you call me?" + site link) to someone you trust.
 * - Phones with a share sheet: navigator.share.
 * - Otherwise: copy to the clipboard, plus SMS and WhatsApp links.
 * - "Include the message itself" is off by default; the original message is
 *   copy/share-only and never goes into the SMS or WhatsApp links.
 */
export function AskFamily({
  lang,
  resultTitle,
  reasons,
  messageText,
  big,
}: {
  lang: Lang;
  resultTitle: string;
  reasons: string[];
  messageText?: string;
  big?: boolean;
}) {
  const ui = getDict(lang).ui;
  const [includeMessage, setIncludeMessage] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [link, setLink] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    setLink(window.location.origin);
    setCanShare(typeof navigator.share === "function");
  }, []);

  const summary = buildAskFamilySummary({ lang, resultTitle, reasons, link });
  const toCopy =
    includeMessage && messageText
      ? withOriginalMessage(summary, messageText, ui.askFamilyMessageLabel)
      : summary;

  function flashCopied() {
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 3500);
  }

  async function ask() {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ text: toCopy });
        return;
      }
      await navigator.clipboard.writeText(toCopy);
      flashCopied();
    } catch {
      // Share sheet cancelled or clipboard blocked: nothing to undo.
    }
  }

  return (
    <div className="ask-family-block">
      <span className="ask-family">
        <button type="button" className={`btn btn-primary${big ? " btn-big" : ""}`} onClick={ask}>
          {ui.askFamily}
        </button>
        {copied && (
          <span className="ask-family-copied" role="status">
            {ui.askFamilyCopied}
          </span>
        )}
      </span>
      {messageText && (
        <label className="ask-family-include">
          <input
            type="checkbox"
            checked={includeMessage}
            onChange={(e) => setIncludeMessage(e.target.checked)}
          />
          <span>{ui.askFamilyIncludeMessage}</span>
        </label>
      )}
      {!canShare && link && (
        <p className="ask-family-links">
          <span className="ask-family-links-label">{ui.askFamilyOrSend}</span>
          <a href={smsHref(summary)}>{ui.askFamilyByText}</a>
          <span aria-hidden="true"> · </span>
          <a href={whatsappHref(summary)} target="_blank" rel="noopener noreferrer">
            {ui.askFamilyByWhatsapp}
          </a>
        </p>
      )}
    </div>
  );
}
