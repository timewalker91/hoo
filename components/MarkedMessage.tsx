import { findQuoteRange } from "../src/lib/highlight.ts";

export type MarkNote = { quote: string; why: string };

type Placed = { noteIndex: number; start: number; end: number };

/**
 * The pasted message shown again like a printed letter, with each verified
 * quote highlighted and numbered to its red-pen note. On wide screens the
 * notes sit in a right gutter; on phones they sit directly under the sheet.
 */
export function MarkedMessage({
  text,
  notes,
  heading,
  notesLabel,
  noFlagsText,
}: {
  text: string;
  notes: MarkNote[];
  heading: string;
  notesLabel: string;
  noFlagsText: string;
}) {
  // Place each note's quote; drop overlapping duplicates (keep the earlier one).
  const placed: Placed[] = [];
  notes.forEach((note, noteIndex) => {
    const r = findQuoteRange(text, note.quote);
    if (!r) return;
    const overlaps = placed.some((p) => r.start < p.end && r.end > p.start);
    if (overlaps) return;
    placed.push({ noteIndex, start: r.start, end: r.end });
  });
  placed.sort((a, b) => a.start - b.start);

  const segments: React.ReactNode[] = [];
  let cursor = 0;
  for (const p of placed) {
    if (p.start > cursor) {
      segments.push(<span key={`t-${cursor}`}>{text.slice(cursor, p.start)}</span>);
    }
    const num = p.noteIndex + 1;
    segments.push(
      <mark key={`h-${p.start}`} className="hl">
        {text.slice(p.start, p.end)}
        <sup className="note-ref">
          <a href={`#note-${num}`} aria-label={`${notesLabel} ${num}`}>
            {num}
          </a>
        </sup>
      </mark>,
    );
    cursor = p.end;
  }
  if (cursor < text.length) {
    segments.push(<span key={`t-${cursor}`}>{text.slice(cursor)}</span>);
  }

  return (
    <section className="section" aria-labelledby="marked-heading">
      <h2 id="marked-heading" className="section-heading">
        {heading}
      </h2>
      <div className="marked-layout">
        <div className="sheet sheet--message">
          <p className="message-text">{segments}</p>
        </div>
        <div className="notes-col">
          {placed.length === 0 ? (
            <p className="notes-empty">{noFlagsText}</p>
          ) : (
            <ol className="notes" aria-label={notesLabel}>
              {placed.map((p) => (
                <li key={p.noteIndex} id={`note-${p.noteIndex + 1}`} className="note">
                  <span className="note-num" aria-hidden="true">
                    {p.noteIndex + 1}
                  </span>
                  <span className="note-why">{notes[p.noteIndex].why}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
