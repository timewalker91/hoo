import { notFound } from "next/navigation";
import { Wordmark } from "../../../components/Wordmark.tsx";

export const dynamic = "force-dynamic";

/**
 * Dev-only cover image for the submission: 1920 x 1080, screenshotted to
 * docs/cover.png. Same design system as the app (paper, ink, highlighter,
 * red pen, stencil verdict word). 404 in production.
 */
export default function CoverPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return (
    <div className="cover">
      <div className="cover-left">
        <Wordmark large />
        <h1 className="cover-headline">
          A <span className="cover-hl">second pair of eyes</span> on scam texts, emails and calls, for
          older adults and their families
        </h1>
        <p className="cover-built">Built with Fireworks Nexus</p>
      </div>
      <div className="cover-right">
        <div className="cover-sheet">
          <div className="cover-verdict">
            <span className="alarm-badge cover-badge" aria-hidden="true">
              !
            </span>
            <span className="verdict-word cover-word">High risk</span>
          </div>
          <p className="cover-msg">
            Your account on vaultpath-invest.example now shows $86,400 in profit! You just need to{" "}
            <mark className="hl">
              pay the 10% withdrawal tax of $8,640
              <sup className="note-ref">1</sup>
            </mark>{" "}
            before the funds can be released.{" "}
            <mark className="hl">
              Send it via USDT to the wallet address in the app
              <sup className="note-ref">2</sup>
            </mark>
            .
          </p>
        </div>
        <ol className="cover-notes">
          <li>
            <span className="cover-note-num">1</span>
            <span>A fee or tax demanded before you can withdraw</span>
          </li>
          <li>
            <span className="cover-note-num">2</span>
            <span>Asks for crypto payment to unlock a payout</span>
          </li>
        </ol>
      </div>
    </div>
  );
}
