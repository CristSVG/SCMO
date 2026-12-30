import { type FairTest, formatMultiple, TEST_VIDEOS_PER_SIDE } from "@/lib/insights";
import type { Source } from "@/lib/video";

const NEXT_STEP: Record<Source, string> = {
  app: "Next up: a video using a suggestion from here.",
  own: "Next up: a video with your own opening and title. Add it under My videos.",
};

function verdict(app: number, own: number): string {
  const ratio = own === 0 ? Infinity : app / own;
  if (ratio >= 1.25) return "The app's suggestions are ahead.";
  if (ratio <= 0.8) return "Your own versions are ahead.";
  return "There's no real difference so far.";
}

function Tally({ label, count }: { label: string; count: number }) {
  const shown = Math.min(count, TEST_VIDEOS_PER_SIDE);
  return (
    <div className="tally">
      <p>
        {label}: {count} of {TEST_VIDEOS_PER_SIDE} measured
      </p>
      <div className="tally-track" aria-hidden="true">
        {Array.from({ length: TEST_VIDEOS_PER_SIDE }, (_, index) => (
          <span key={index} className={index < shown ? "is-done" : undefined} />
        ))}
      </div>
    </div>
  );
}

export function FairTestPanel({ test }: { test: FairTest }) {
  const { app, own } = test.medianMultiple;
  return (
    <section className="panel stack">
      <h2>Is this app helping?</h2>
      {test.finished && app !== null && own !== null ? (
        <p>
          {verdict(app, own)} Half of the app&apos;s videos got more than {formatMultiple(app)} your
          usual views, against {formatMultiple(own)} for your own.
        </p>
      ) : (
        <p>Take turns between its suggestions and your own ideas, then compare the views.</p>
      )}
      <Tally label="With the app" count={test.measured.app} />
      <Tally label="On your own" count={test.measured.own} />
      {!test.finished && (
        <p className="soft">
          {test.next
            ? NEXT_STEP[test.next]
            : "You've made enough videos. Add the missing views to finish."}
        </p>
      )}
    </section>
  );
}
