import { describe, expect, it } from "vitest";
import {
  fairTest,
  groupByHookStyle,
  groupByLength,
  groupByTopic,
  median,
  scoreVideos,
  usualViews,
} from "@/lib/insights";
import type { Video } from "@/lib/video";

let nextId = 1;
const video = (changes: Partial<Video> = {}): Video => ({
  id: nextId++,
  draftId: null,
  format: "short",
  source: "own",
  title: "Title",
  hook: "Hook",
  hookStyle: "question",
  topic: "",
  lengthSeconds: null,
  postedOn: "2026-01-10",
  viewsAt7Days: 100,
  averagePercentViewed: null,
  youtubeId: null,
  statsFromYoutube: false,
  createdOn: "2026-01-10",
  ...changes,
});
const withViews = (...views: number[]) => views.map((viewsAt7Days) => video({ viewsAt7Days }));

describe("median", () => {
  it("handles odd, even and empty lists", () => {
    expect(median([9, 1, 5])).toBe(5);
    expect(median([1, 2, 3, 10])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("scoring", () => {
  it("needs three results before it names a usual", () => {
    expect(usualViews(withViews(100, 200)).short).toBeNull();
    expect(usualViews(withViews(100, 200, 900)).short).toBe(200);
  });

  it("compares each video with its own format", () => {
    const shorts = withViews(100, 200, 400);
    const longs = [1000, 2000, 6000].map((v) => video({ format: "long", viewsAt7Days: v }));
    expect(scoreVideos([...shorts, ...longs]).map((v) => v.multiple)).toEqual([0.5, 1, 2, 0.5, 1, 3]);
  });

  it("skips videos with no result yet and never divides by zero", () => {
    expect(scoreVideos([...withViews(0, 0, 0)])).toEqual([]);
    expect(scoreVideos([...withViews(1, 2, 3), video({ viewsAt7Days: null })])).toHaveLength(3);
  });
});

describe("grouping", () => {
  it("does not let one lucky hit lead the list", () => {
    const steady = [100, 100, 120].map((v) => video({ hookStyle: "story", viewsAt7Days: v }));
    const lucky = video({ hookStyle: "bold_claim", viewsAt7Days: 5000 });
    const groups = groupByHookStyle(scoreVideos([lucky, ...steady]));
    expect(groups.map((g) => [g.key, g.strength])).toEqual([
      ["story", "early_sign"],
      ["bold_claim", "too_few"],
    ]);
  });

  it("merges topics that differ only in case and spacing", () => {
    const topics = ["Baking", "baking ", ""].map((topic) => video({ topic }));
    const groups = groupByTopic(scoreVideos(topics));
    expect(groups.map((g) => [g.key, g.videos.length])).toEqual([["baking", 2]]);
  });

  it("puts lengths in the right band at the edges", () => {
    const lengths = [14, 15, 60].map((lengthSeconds) => video({ lengthSeconds }));
    expect(groupByLength(scoreVideos(lengths)).map((g) => g.key).sort()).toEqual([
      "1 to 3 minutes",
      "15 to 30 seconds",
      "Under 15 seconds",
    ]);
  });
});

describe("fair test", () => {
  it("starts with the app and then alternates", () => {
    expect(fairTest([]).next).toBe("app");
    expect(fairTest([video({ source: "app" })]).next).toBe("own");
    expect(fairTest([video({ source: "app" }), video()]).next).toBe("app");
  });

  it("ignores the user's videos from before the app was used", () => {
    const before = [1, 2, 3].map(() => video({ postedOn: "2025-12-01" }));
    const test = fairTest([...before, video({ source: "app", postedOn: "2026-01-05" }), video()]);
    expect(test.saved).toEqual({ app: 1, own: 1 });
    expect(test.measured).toEqual({ app: 1, own: 1 });
  });

  it("finishes only when both sides have ten results", () => {
    const side = (source: Video["source"], count: number, viewsAt7Days: number | null) =>
      Array.from({ length: count }, () => video({ source, viewsAt7Days }));
    const waiting = fairTest([...side("app", 10, 300), ...side("own", 10, null)]);
    expect([waiting.next, waiting.finished]).toEqual([null, false]);
    const done = fairTest([...side("app", 10, 300), ...side("own", 10, 100)]);
    expect(done.finished).toBe(true);
    expect(done.medianMultiple).toEqual({ app: 1.5, own: 0.5 });
  });
});
