import type { Metadata } from "next";
import Link from "next/link";
import { FormatTag } from "@/components/format-tag";
import { listVideos } from "@/lib/db";
import { formatMultiple, scoreVideos } from "@/lib/insights";
import type { Video } from "@/lib/video";

export const metadata: Metadata = { title: "My videos" };
// Reads the local database, so it has to be rendered on every visit.
export const dynamic = "force-dynamic";

const numbers = new Intl.NumberFormat("en");
const dates = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

function resultText(video: Video): string {
  if (video.viewsAt7Days !== null) return `${numbers.format(video.viewsAt7Days)} views`;
  return video.postedOn ? "Needs views" : "Not posted yet";
}

export default function VideosPage() {
  const videos = listVideos();
  const multiples = new Map(scoreVideos(videos).map((video) => [video.id, video.multiple]));

  return (
    <div className="sections">
      <div className="page-intro-row">
        <div className="page-intro">
          <h1>My videos</h1>
          <p className="soft">
            Seven days after posting, open a video here and add its views. That&apos;s what the app
            learns from.
          </p>
        </div>
        <Link href="/videos/new" className="button">
          Add a video
        </Link>
      </div>

      {videos.length === 0 ? (
        <div className="panel stack">
          <h2>Start with videos you&apos;ve already posted</h2>
          <p>
            Add at least three per format and the app can work out your usual views. Ten or more
            gives your first useful comparisons.
          </p>
        </div>
      ) : (
        <ul className="rows">
          {videos.map((video) => {
            const multiple = multiples.get(video.id);
            return (
              <li key={video.id} className="row">
                <div className="stack-tight">
                  <Link href={`/videos/${video.id}`} className="row-link">
                    {video.title}
                  </Link>
                  <span className="small">
                    <FormatTag format={video.format} />
                    {video.source === "app" && <span className="soft">, suggested by this app</span>}
                  </span>
                </div>
                <span className="small soft">
                  {video.postedOn ? dates.format(new Date(`${video.postedOn}T00:00:00Z`)) : "Planned"}
                </span>
                <span className="stack-tight row-number">
                  <span>{resultText(video)}</span>
                  {multiple !== undefined && (
                    <span className="small soft">{formatMultiple(multiple)} your usual</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
