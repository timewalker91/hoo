/**
 * The wordmark: "Second Look" with a yellow highlighter swipe behind "Look" —
 * the same gesture the app uses to mark a message, in one restrained stroke.
 * The app icons carry the same mark (Second / Look on a yellow swipe).
 */
export function Wordmark({ large }: { large?: boolean }) {
  return (
    <span className={`wordmark${large ? " wordmark--large" : ""}`}>
      Second <span className="wordmark-look">Look</span>
    </span>
  );
}
