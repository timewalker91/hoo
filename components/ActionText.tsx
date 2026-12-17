import type { ReactNode } from "react";

const TOKEN_RE =
  /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}|\b(?:[a-z0-9-]+\.)+(?:gov|org|com|net|edu)\b/gi;

/** Renders fixed action text with phone numbers as tel: links and websites as links. */
export function ActionText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const re = new RegExp(TOKEN_RE.source, "gi");
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const token = m[0];
    const digits = token.replace(/\D/g, "");
    if (digits.length >= 10) {
      parts.push(
        <a key={m.index} className="inline-link" href={`tel:+1${digits.slice(-10)}`}>
          {token}
        </a>,
      );
    } else {
      parts.push(
        <a
          key={m.index}
          className="inline-link"
          href={`https://${token.toLowerCase()}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {token}
        </a>,
      );
    }
    last = m.index + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
