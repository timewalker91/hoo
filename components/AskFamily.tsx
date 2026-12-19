"use client";

import { useEffect, useRef, useState } from "react";
import { getDict, type Lang } from "../src/lib/i18n.ts";

/**
 * "Ask my family": send a short summary to a family member or friend so they
 * can call back. Uses the phone's share sheet when there is one, otherwise
 * copies the summary to the clipboard. (Full fallbacks — SMS and WhatsApp
 * links, and the optional "include the message itself" — come with 9b.)
 */
export function AskFamily({ lang, resultTitle, big }: { lang: Lang; resultTitle: string; big?: boolean }) {
  const ui = getDict(lang).ui;
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function ask() {
    const text = ui.askFamilyText.replace("{result}", resultTitle);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 3000);
    } catch {
      // Share sheet cancelled or clipboard blocked: nothing to undo.
    }
  }

  return (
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
  );
}
