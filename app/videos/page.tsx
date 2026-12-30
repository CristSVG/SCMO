import type { Metadata } from "next";
import Link from "next/link";
import { FormatTag } from "@/components/format-tag";
import { HookStylePicker } from "@/components/hook-style-picker";
import { YoutubeControls } from "@/components/youtube-controls";
import { listVideos } from "@/lib/db";
import { formatMultiple, scoreVideos } from "@/lib/insights";
import type { Video } from "@/lib/video";
import { getConnection } from "@/lib/youtube/connection";

export const metadata: Metadata = { title: "My videos" };
// Reads the local database, so it has to be rendered on every visit.
export const dynamic = "force-dynamic";

const numbers = new Intl.NumberFormat("en");
const dates = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

function resultText(video: Video): string {
  if (video.viewsAt7Days !== null) return `${numbers.format(video.viewsAt7Days)} views`;
  if (video.youtubeId !== null) return "No stats yet";
  return video.postedOn ? "Needs views" : "Not posted yet";
}

export default function VideosPage() {
  const videos = listVideos();
  const connected = getConnection() !== null;
  const undescribed = videos.filter((video) => video.postedOn && video.hookStyle === null).length;
  const multiples = new Map(scoreVideos(videos).map((video) => [video.id, video.multiple]));

  return (
    <div className="sections">
      <div className="page-intro-row">
        <div className="page-intro">
          <h1>My videos</h1>
          <p className="soft">
            {connected
              ? "Import again about 10 days after posting to get a video's first-week stats. For Reels, add the views yourself after seven days."
              : "Seven days after posting, open a video here and add its views. That's what the app learns from."}
          </p>
        </div>
        <Link href="/videos/new" className="button button-quiet">
          Add a video
        </Link>
      </div>

      <YoutubeControls connected={connected} compact />

      {undescribed > 0 && (
        <p className="panel">
          <strong>
            {undescribed} {undescribed === 1 ? "video needs" : "videos need"} an opening style.
          </strong>{" "}
          Pick the closest one below, so What works can compare your openings.
        </p>
      )}

      {videos.length === 0 ? (
        <div className="panel stack">
          <h2>Start with videos you&apos;ve already posted</h2>
          <p>
            Import them from YouTube, or add them yourself. With at least three per format, the app
            can work out your usual views. Ten or more gives your first useful comparisons.
          </p>
        </div>
      ) : (
        <ul className="rows">
          {videos.map((video) => {
            const multiple = multiples.get(video.id);
            return (
              <li key={video.id} className="row row-video">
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
                <HookStylePicker id={video.id} title={video.title} chosen={video.hookStyle} />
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
