import type { Format, HookStyle, Source, Video } from "@/lib/video";
import { FORMATS } from "@/lib/video";

/** Fewer results than this and "your usual" would just be one or two videos. */
export const MIN_VIDEOS_FOR_USUAL = 3;
export const MIN_VIDEOS_FOR_EARLY_SIGN = 3;
export const MIN_VIDEOS_FOR_PATTERN = 6;
export const TEST_VIDEOS_PER_SIDE = 10;

export type Strength = "too_few" | "early_sign" | "pattern";

/** A video with its views expressed as a multiple of the usual for its format. */
export type ScoredVideo = Video & { multiple: number };

export type Group<Key extends string> = {
  key: Key;
  videos: ScoredVideo[];
  medianMultiple: number;
  medianPercentViewed: number | null;
  strength: Strength;
};

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function usualViews(videos: Video[]): Record<Format, number | null> {
  const usual = { long: null, short: null, reel: null } as Record<Format, number | null>;
  for (const format of FORMATS) {
    const views = videos
      .filter((video) => video.format === format)
      .flatMap((video) => (video.viewsAt7Days === null ? [] : [video.viewsAt7Days]));
    // A usual of zero can't be compared against, so treat it as not known yet.
    if (views.length >= MIN_VIDEOS_FOR_USUAL) usual[format] = median(views) || null;
  }
  return usual;
}

/** Scores against each video's own format, because a Short and a long video reach different numbers. */
export function scoreVideos(videos: Video[]): ScoredVideo[] {
  const usual = usualViews(videos);
  return videos.flatMap((video) => {
    const baseline = usual[video.format];
    if (video.viewsAt7Days === null || baseline === null) return [];
    return [{ ...video, multiple: video.viewsAt7Days / baseline }];
  });
}

function strengthOf(count: number): Strength {
  if (count >= MIN_VIDEOS_FOR_PATTERN) return "pattern";
  if (count >= MIN_VIDEOS_FOR_EARLY_SIGN) return "early_sign";
  return "too_few";
}

function groupBy<Key extends string, Item extends ScoredVideo>(
  videos: Item[],
  keyOf: (video: Item) => Key,
): Group<Key>[] {
  const byKey = new Map<Key, Item[]>();
  for (const video of videos) {
    const key = keyOf(video);
    byKey.set(key, [...(byKey.get(key) ?? []), video]);
  }
  return [...byKey].map(([key, members]) => ({
    key,
    videos: members,
    medianMultiple: median(members.map((video) => video.multiple)) ?? 0,
    medianPercentViewed: median(
      members.flatMap((video) =>
        video.averagePercentViewed === null ? [] : [video.averagePercentViewed],
      ),
    ),
    strength: strengthOf(members.length),
  }));
}

/** Groups with enough videos come first, so a single lucky hit never tops the list. */
function bestSupportedFirst<Key extends string>(a: Group<Key>, b: Group<Key>): number {
  const tooFewLast = Number(a.strength === "too_few") - Number(b.strength === "too_few");
  return tooFewLast || b.medianMultiple - a.medianMultiple;
}

export function groupByHookStyle(videos: ScoredVideo[]): Group<HookStyle>[] {
  const labelled = videos.flatMap((video) =>
    video.hookStyle === null ? [] : [{ ...video, hookStyle: video.hookStyle }],
  );
  return groupBy(labelled, (video) => video.hookStyle).sort(bestSupportedFirst);
}

export function groupByTopic(videos: ScoredVideo[]): Group<string>[] {
  const withTopic = videos.filter((video) => video.topic.trim() !== "");
  return groupBy(withTopic, (video) => video.topic.trim().toLowerCase()).sort(bestSupportedFirst);
}

const LENGTH_BANDS: { under: number; label: string }[] = [
  { under: 15, label: "Under 15 seconds" },
  { under: 30, label: "15 to 30 seconds" },
  { under: 60, label: "30 to 60 seconds" },
  { under: 180, label: "1 to 3 minutes" },
  { under: 480, label: "3 to 8 minutes" },
  { under: 900, label: "8 to 15 minutes" },
  { under: Infinity, label: "15 minutes or more" },
];

export function groupByLength(videos: ScoredVideo[]): Group<string>[] {
  const labelOf = (seconds: number) =>
    LENGTH_BANDS.find((band) => seconds < band.under)?.label ?? "";
  return groupBy(
    videos.filter((video) => video.lengthSeconds !== null),
    (video) => labelOf(video.lengthSeconds ?? 0),
  ).sort(bestSupportedFirst);
}

export type FairTest = {
  saved: Record<Source, number>;
  measured: Record<Source, number>;
  medianMultiple: Record<Source, number | null>;
  /** Whose version to make next so both sides fill up evenly, or null once both are full. */
  next: Source | null;
  finished: boolean;
};

/**
 * Compares videos made with the app against the user's own from the same period.
 * Videos posted before the first app-made one are left out: a channel changes over
 * time, so counting them would credit the app for growth it didn't cause.
 */
export function fairTest(videos: Video[]): FairTest {
  const dateOf = (video: Video) => video.postedOn ?? video.createdOn;
  const appDates = videos.filter((video) => video.source === "app").map(dateOf).sort();
  const start = appDates[0];
  const inTest = start === undefined ? [] : videos.filter((video) => dateOf(video) >= start);
  const scored = scoreVideos(videos).filter((video) => dateOf(video) >= (start ?? ""));

  const countSaved = (source: Source) => inTest.filter((video) => video.source === source).length;
  const multiples = (source: Source) =>
    start === undefined
      ? []
      : scored.filter((video) => video.source === source).map((video) => video.multiple);

  const saved = { app: countSaved("app"), own: countSaved("own") };
  const measured = { app: multiples("app").length, own: multiples("own").length };
  const bothFull = saved.app >= TEST_VIDEOS_PER_SIDE && saved.own >= TEST_VIDEOS_PER_SIDE;

  return {
    saved,
    measured,
    medianMultiple: { app: median(multiples("app")), own: median(multiples("own")) },
    next: bothFull ? null : saved.app <= saved.own ? "app" : "own",
    finished:
      measured.app >= TEST_VIDEOS_PER_SIDE && measured.own >= TEST_VIDEOS_PER_SIDE,
  };
}

export function formatMultiple(multiple: number): string {
  return `${multiple >= 10 ? Math.round(multiple) : multiple.toFixed(1)}x`;
}
