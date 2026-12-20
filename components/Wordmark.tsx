import { OwlMark } from "./Owl.tsx";

/**
 * The wordmark: the mini owl head + "Hoo" (heavy 800). The app icons carry
 * the same mini owl head.
 */
export function Wordmark({ large }: { large?: boolean }) {
  return (
    <span className={`wordmark${large ? " wordmark--large" : ""}`}>
      <OwlMark size={large ? 44 : 30} />
      <span className="wordmark-text">Hoo</span>
    </span>
  );
}
