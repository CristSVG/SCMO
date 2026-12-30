import type { Metadata } from "next";
import Link from "next/link";
import { Comparison } from "@/components/comparison";
import { FairTestPanel } from "@/components/fair-test";
import { FormatTag } from "@/components/format-tag";
import { listVideos } from "@/lib/db";
import {
  fairTest,
  groupByHookStyle,
  groupByLength,
  groupByTopic,
  MIN_VIDEOS_FOR_USUAL,
  scoreVideos,
  usualViews,
} from "@/lib/insights";
import { FORMATS, HOOK_STYLE_LABEL, type HookStyle } from "@/lib/video";

export const metadata: Metadata = { title: "What works" };
// Reads the local database, so it has to be rendered on every visit.
export const dynamic = "force-dynamic";

const numbers = new Intl.NumberFormat("en");

export default function ResultsPage() {
  const videos = listVideos();
  const scored = scoreVideos(videos);
  const usual = usualViews(videos);

  if (scored.length === 0) {
    return (
      <div className="sections">
        <h1>What works for you</h1>
        <div className="panel stack">
          <h2>Add {MIN_VIDEOS_FOR_USUAL} videos in one format to begin</h2>
          <p>
            Once the app knows your usual views, it can show which openings, topics and lengths beat
            them. Videos you&apos;ve already posted count.
          </p>
          <div className="button-row">
            <Link href="/youtube" className="button">
              Import from YouTube
            </Link>
            <Link href="/videos/new" className="button button-quiet">
              Add a video
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const comparisons = [
    {
      heading: "Openings",
      groups: groupByHookStyle(scored),
      nameOf: (key: string) => HOOK_STYLE_LABEL[key as HookStyle],
    },
    {
      heading: "Topics",
      groups: groupByTopic(scored),
      nameOf: (key: string) => key.charAt(0).toUpperCase() + key.slice(1),
    },
    { heading: "Length", groups: groupByLength(scored), nameOf: (key: string) => key },
  ].filter(({ groups }) => groups.length > 0);

  return (
    <div className="sections">
      <div className="page-intro">
        <h1>What works for you</h1>
        <p className="soft">
          Each dot is a video, compared with your usual views for that format. Dots to the right of
          the line did better than usual.
        </p>
        <ul className="legend">
          {FORMATS.map((format) => (
            <li key={format}>
              <FormatTag format={format} />
              <span className="soft">
                {usual[format] === null
                  ? `, needs ${MIN_VIDEOS_FOR_USUAL} with views`
                  : `, usually ${numbers.format(Math.round(usual[format]))} views`}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {comparisons.map(({ heading, groups, nameOf }) => (
        <section key={heading} className="stack">
          <h2>{heading}</h2>
          <Comparison groups={groups} nameOf={nameOf} />
        </section>
      ))}
      <FairTestPanel test={fairTest(videos)} />
    </div>
  );
}
