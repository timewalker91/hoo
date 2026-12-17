export type TrackerView = {
  scam_type: string;
  name: string;
  currentIndex: number;
  stages: { id: string; label: string; next: string }[];
};

/** Where this script goes next: the ordered stages, the current one circled in red pen. */
export function ScriptTracker({
  tracker,
  heading,
  currentLabel,
  nextPrefix,
}: {
  tracker: TrackerView;
  heading: string;
  currentLabel: string;
  nextPrefix: string;
}) {
  const current = tracker.stages[tracker.currentIndex];
  return (
    <section className="section" aria-labelledby="tracker-heading">
      <h2 id="tracker-heading" className="section-heading">
        {heading}
      </h2>
      <p className="tracker-name">{tracker.name}</p>
      <div className="tracker-scroll">
        <ol className="tracker">
          {tracker.stages.map((stage, i) => {
            const isCurrent = i === tracker.currentIndex;
            return (
              <li
                key={stage.id}
                className={isCurrent ? "stage stage--current" : "stage"}
                aria-current={isCurrent ? "step" : undefined}
              >
                <span className="stage-label">{stage.label}</span>
                {isCurrent && <span className="sr-only"> — {currentLabel}</span>}
              </li>
            );
          })}
        </ol>
      </div>
      <p className="tracker-next">
        <strong>{nextPrefix}</strong> {current?.next}
      </p>
    </section>
  );
}
