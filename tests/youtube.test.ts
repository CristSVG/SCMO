import { describe, expect, it } from "vitest";
import type { Video } from "@/lib/video";
import type { Upload } from "@/lib/youtube/api";
import { firstWeek, parseDuration, type Report, summarize } from "@/lib/youtube/first-week";
import { findMatch, isUntouchedImport, mergeUpload } from "@/lib/youtube/match";

describe("first week", () => {
  it("uses YouTube's Pacific day, not the UTC one", () => {
    const week = firstWeek("2026-03-10T05:00:00Z", new Date("2026-06-01T00:00:00Z"));
    expect(week).toEqual({ startDate: "2026-03-09", endDate: "2026-03-15", settled: true });
  });

  it("waits until YouTube has finished counting", () => {
    const published = "2026-03-01T20:00:00Z";
    expect(firstWeek(published, new Date("2026-03-10T20:00:00Z")).settled).toBe(false);
    expect(firstWeek(published, new Date("2026-03-11T20:00:00Z")).settled).toBe(true);
  });
});

describe("duration", () => {
  it("reads YouTube's format", () => {
    expect(["PT45S", "PT12M", "PT1H2M3S", "P1DT1S"].map(parseDuration)).toEqual([45, 720, 3723, 86401]);
    expect(["", "P0D", "45"].map(parseDuration)).toEqual([null, null, null]);
  });
});

const report = (rows?: Report["rows"]): Report => ({
  columnHeaders: ["day", "creatorContentType", "engagedViews", "views", "averageViewPercentage"].map(
    (name) => ({ name }),
  ),
  rows,
});

describe("summary", () => {
  it("adds engaged views and weights the percentage by them", () => {
    const days = report([
      ["2026-03-01", "SHORTS", 300, 900, 80],
      ["2026-03-02", "SHORTS", 100, 100, 40],
    ]);
    expect(summarize(days)).toEqual({ views: 400, averagePercentViewed: 70, kind: "short" });
  });

  it("uses plain views where engaged views are missing", () => {
    const old = report([["2020-01-01", "VIDEO_ON_DEMAND", 0, 50, 30]]);
    expect(summarize(old)).toEqual({ views: 50, averagePercentViewed: 30, kind: "long" });
  });

  it("follows the column names, not their order", () => {
    const shuffled: Report = {
      columnHeaders: ["views", "averageViewPercentage", "engagedViews", "creatorContentType"].map((name) => ({ name })),
      rows: [[20, 50, 10, "LIVE_STREAM"]],
    };
    expect(summarize(shuffled)).toEqual({ views: 10, averagePercentViewed: 50, kind: "live" });
  });

  it("reports nothing when YouTube has nothing", () => {
    expect(summarize(report())).toBeNull();
  });
});

const upload: Upload = {
  youtubeId: "aaaaaaaaaaa",
  title: "Bakery bread in a cheap pan",
  publishedAt: "2026-03-01T20:00:00Z",
  lengthSeconds: 40,
  likelyFormat: "short",
};
const planned: Video = {
  id: 7,
  draftId: 3,
  format: "short",
  source: "app",
  title: "bakery bread  in a cheap pan ",
  hook: "Knock knock",
  hookStyle: "question",
  topic: "bread",
  lengthSeconds: null,
  postedOn: null,
  viewsAt7Days: null,
  averagePercentViewed: null,
  youtubeId: null,
  statsFromYoutube: false,
  createdOn: "2026-02-28",
};

describe("matching", () => {
  it("prefers the YouTube id, then the title", () => {
    const linked = { ...planned, id: 8, title: "Renamed", youtubeId: upload.youtubeId };
    expect(findMatch(upload, [planned, linked])?.id).toBe(8);
    expect(findMatch(upload, [planned])?.id).toBe(7);
  });

  it("never claims a Reel or a video linked to something else", () => {
    expect(findMatch(upload, [{ ...planned, format: "reel" }])).toBeNull();
    expect(findMatch(upload, [{ ...planned, youtubeId: "bbbbbbbbbbb" }])).toBeNull();
  });

  it("keeps what the person entered and fills in YouTube's facts", () => {
    const merged = mergeUpload(upload, planned, { views: 500, averagePercentViewed: 66, kind: "short" });
    expect(merged).toMatchObject({
      source: "app",
      draftId: 3,
      hookStyle: "question",
      topic: "bread",
      viewsAt7Days: 500,
      statsFromYoutube: true,
    });
  });

  it("does not erase earlier numbers when there is nothing new", () => {
    const measured = { ...planned, viewsAt7Days: 500, statsFromYoutube: true, format: "long" as const };
    expect(mergeUpload(upload, measured, null)).toMatchObject({
      viewsAt7Days: 500,
      statsFromYoutube: true,
      format: "long",
    });
  });

  it("only treats undescribed imports as safe to fold away", () => {
    const imported = { ...planned, draftId: null, hook: "", hookStyle: null, topic: "", youtubeId: "aaaaaaaaaaa" };
    expect(isUntouchedImport(imported)).toBe(true);
    expect(isUntouchedImport({ ...imported, topic: "bread" })).toBe(false);
  });
});
