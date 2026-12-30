import type { Video, VideoInput } from "@/lib/video";
import type { Upload } from "@/lib/youtube/api";
import type { Measurement } from "@/lib/youtube/first-week";

const plain = (title: string) => title.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

/** Finds the saved video an upload belongs to: by its YouTube id, or else by an identical title. */
export function findMatch(upload: Upload, videos: Video[]): Video | null {
  return (
    videos.find((video) => video.youtubeId === upload.youtubeId) ??
    videos.find(
      (video) =>
        video.youtubeId === null &&
        video.format !== "reel" &&
        plain(video.title) === plain(upload.title),
    ) ??
    null
  );
}

/** An imported video nobody has described yet, so nothing is lost by folding it into another. */
export function isUntouchedImport(video: Video): boolean {
  return (
    video.youtubeId !== null &&
    video.draftId === null &&
    video.hook === "" &&
    video.hookStyle === null &&
    video.topic === ""
  );
}

function localDay(timestamp: string): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** What to store for an upload. Only YouTube's own facts change on a video that's already saved. */
export function mergeUpload(
  upload: Upload,
  saved: Video | null,
  measured: Measurement | null,
): VideoInput {
  const kind = measured?.kind === "live" ? null : measured?.kind;
  return {
    draftId: saved?.draftId ?? null,
    format: kind ?? saved?.format ?? upload.likelyFormat,
    source: saved?.source ?? "own",
    title: upload.title,
    hook: saved?.hook ?? "",
    hookStyle: saved?.hookStyle ?? null,
    topic: saved?.topic ?? "",
    lengthSeconds: upload.lengthSeconds ?? saved?.lengthSeconds ?? null,
    postedOn: localDay(upload.publishedAt),
    viewsAt7Days: measured?.views ?? saved?.viewsAt7Days ?? null,
    averagePercentViewed: measured?.averagePercentViewed ?? saved?.averagePercentViewed ?? null,
    youtubeId: upload.youtubeId,
    statsFromYoutube: measured !== null || (saved?.statsFromYoutube ?? false),
  };
}
