import { notFound } from "next/navigation";
import { ResultView } from "../../../components/ResultView.tsx";
import { Wordmark } from "../../../components/Wordmark.tsx";
import { PREVIEW_FIXTURES } from "./fixtures.ts";

export const dynamic = "force-dynamic";

/**
 * Dev-only visual preview: renders each verdict level from fixture results
 * (including the tracker and a Chinese example). 404 in production.
 */
export default async function DevPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ only?: string; bare?: string }>;
}) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  // ?only=<key> shows one fixture (handy for screenshots of the alarm).
  // ?bare=1 hides the dev header, note and labels (for README screenshots).
  const { only, bare } = await searchParams;
  const fixtures = only ? PREVIEW_FIXTURES.filter((f) => f.key === only) : PREVIEW_FIXTURES;
  const clean = bare === "1";
  return (
    <main className="app app--result">
      {!clean && (
        <>
          <header className="topbar">
            <Wordmark />
            <span className="preview-label">/dev/preview</span>
          </header>
          <p className="preview-note">
            Dev-only preview with fixture results. The real page never shows fake model output.
          </p>
        </>
      )}
      {fixtures.map((f) => (
        <section key={f.key} className="preview-block">
          {!clean && <p className="preview-label">{f.label}</p>}
          <ResultView
            result={f.result}
            lang={f.lang}
            messageText={f.messageText}
            stampKey={1}
            source={f.source}
          />
        </section>
      ))}
    </main>
  );
}
