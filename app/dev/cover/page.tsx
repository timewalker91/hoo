import { notFound } from "next/navigation";
import { Wordmark } from "../../../components/Wordmark.tsx";
import { Owl } from "../../../components/Owl.tsx";

export const dynamic = "force-dynamic";

/**
 * Dev-only cover image for the submission: 1920 x 1080, screenshotted to
 * docs/cover.png. Same design system as the app (bg #F3F5F8, ink, the one
 * highlighter mark, the red verdict card, Hoo the owl). 404 in production.
 */
export default function CoverPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return (
    <div className="cover">
      <div className="cover-left">
        <div className="cover-owl">
          <Owl state="calm" size="xl" label="Hoo the owl" />
        </div>
        <Wordmark large />
        <h1 className="cover-headline">
          Scam <span className="hl-mark">or not?</span>
        </h1>
        <p className="cover-line">Hoo tells you in seconds.</p>
      </div>
      <div className="cover-right">
        <div className="cover-card">
          <div className="cover-verdict">
            <span className="cover-bang" aria-hidden="true">
              !
            </span>
            <span className="cover-word">High risk</span>
          </div>
          <p className="cover-explain">Strong signs of a scam — stop now and check before you pay anything.</p>
          <div className="cover-quote">
            <p>
              Your account now shows $86,400 in profit! You just need to{" "}
              <mark className="cover-mark">pay the 10% withdrawal tax of $8,640</mark> before the funds can be
              released.
            </p>
          </div>
          <p className="cover-why">
            <span className="cover-note-num" aria-hidden="true">
              1
            </span>
            A fee or tax demanded before you can withdraw
          </p>
        </div>
      </div>
      <p className="cover-built">Built with Fireworks Nexus</p>
    </div>
  );
}
