import { describe, expect, it } from "vitest";
import { EMPTY_VIDEO_FORM, formatLength, parseLength, parseVideoForm } from "@/lib/video-form";

const valid = { ...EMPTY_VIDEO_FORM, format: "short", title: "A title", hookStyle: "story" };

describe("length", () => {
  it("reads seconds and minutes:seconds", () => {
    expect(["45", "0:45", "12:30"].map(parseLength)).toEqual([45, 45, 750]);
    expect(["", "0", "1:75", "abc", "-5"].map(parseLength)).toEqual([null, null, null, null, null]);
    expect(formatLength(65)).toBe("1:05");
  });
});

describe("video form", () => {
  it("leaves empty optional fields as null", () => {
    const result = parseVideoForm(valid);
    expect(result).toMatchObject({
      ok: true,
      video: { lengthSeconds: null, postedOn: null, viewsAt7Days: null, averagePercentViewed: null },
    });
  });

  it("accepts numbers the way platforms display them", () => {
    const result = parseVideoForm({
      ...valid,
      postedOn: "2026-01-02",
      viewsAt7Days: "12,400",
      averagePercentViewed: "104.5 %",
    });
    expect(result).toMatchObject({ ok: true, video: { viewsAt7Days: 12400, averagePercentViewed: 104.5 } });
  });

  it("explains each problem next to its field", () => {
    const result = parseVideoForm({ ...EMPTY_VIDEO_FORM, viewsAt7Days: "12.4K", length: "long" });
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(Object.keys(result.errors).sort()).toEqual([
        "format",
        "hookStyle",
        "length",
        "title",
        "viewsAt7Days",
      ]);
  });

  it("asks for a date when views are given", () => {
    const result = parseVideoForm({ ...valid, viewsAt7Days: "500" });
    expect(result).toMatchObject({ ok: false, errors: { postedOn: expect.any(String) } });
  });
});
