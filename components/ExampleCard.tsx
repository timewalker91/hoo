import { getDict, type Lang } from "../src/lib/i18n.ts";

/**
 * A small "Example" card beside the form (stacked under it on phones): a
 * made-up scam text marked up the way Second Look marks a real one —
 * highlighter marks, red-pen notes, and the verdict chip. Static and light,
 * so the form stays the main thing. Fictional: .example domain, no real
 * person or number.
 */
export function ExampleCard({ lang }: { lang: Lang }) {
  const ui = getDict(lang).ui;
  const text = ui.exampleText;
  const marks = [ui.exampleHl1, ui.exampleHl2].filter(Boolean);
  // Split the text around the two highlighted phrases, keeping their order.
  const parts: React.ReactNode[] = [];
  let rest = text;
  let n = 0;
  for (const phrase of marks) {
    const i = rest.indexOf(phrase);
    if (i < 0) continue;
    if (i > 0) parts.push(rest.slice(0, i));
    n++;
    parts.push(
      <mark key={n} className="hl example-hl">
        {phrase}
        <sup className="note-ref" aria-hidden="true">
          {n}
        </sup>
      </mark>,
    );
    rest = rest.slice(i + phrase.length);
  }
  if (rest) parts.push(rest);

  return (
    <aside className="example-card" aria-label={ui.exampleLabel}>
      <p className="example-tag">{ui.exampleLabel}</p>
      <div className="example-sheet">
        <p className="example-text">{parts}</p>
        <p className="example-verdict">
          <span className="example-chip">{ui.exampleVerdict}</span>
        </p>
      </div>
      <ol className="example-notes">
        <li>
          <span className="example-note-num" aria-hidden="true">
            1
          </span>
          {ui.exampleNote1}
        </li>
        <li>
          <span className="example-note-num" aria-hidden="true">
            2
          </span>
          {ui.exampleNote2}
        </li>
      </ol>
      <p className="example-caption">{ui.exampleCaption}</p>
    </aside>
  );
}
