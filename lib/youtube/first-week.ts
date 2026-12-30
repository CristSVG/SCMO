import type { Format } from "@/lib/video";

/** YouTube reports by calendar day in Pacific time, whatever the creator's own time zone. */
const pacificDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" });

/** YouTube can take 72 hours after a day ends to finish counting it. */
const DAYS_UNTIL_SETTLED = 10;

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export type FirstWeek = { startDate: string; endDate: string; settled: boolean };

/** The day a video went up plus the six after it. */
export function firstWeek(publishedAt: string, now: Date): FirstWeek {
  const startDate = pacificDay.format(new Date(publishedAt));
  return {
    startDate,
    endDate: addDays(startDate, 6),
    settled: pacificDay.format(now) >= addDays(startDate, DAYS_UNTIL_SETTLED),
  };
}

/** Reads YouTube's duration text, such as PT1H2M3S. */
export function parseDuration(text: string): number | null {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text);
  if (!match) return null;
  const [days, hours, minutes, seconds] = match.slice(1).map((part) => Number(part ?? 0));
  return ((days * 24 + hours) * 60 + minutes) * 60 + seconds || null;
}

export type Report = {
  columnHeaders: { name: string }[];
  rows?: (string | number)[][];
};

export type Measurement = {
  views: number;
  averagePercentViewed: number;
  /** Null when YouTube doesn't say. */
  kind: Extract<Format, "long" | "short"> | "live" | null;
};

const KINDS: Record<string, Measurement["kind"]> = {
  SHORTS: "short",
  VIDEO_ON_DEMAND: "long",
  LIVE_STREAM: "live",
};

/** Adds up one video's daily rows. Returns null when YouTube has nothing to report. */
export function summarize(report: Report): Measurement | null {
  const column = (name: string) => report.columnHeaders.findIndex((header) => header.name === name);
  const [kindAt, engagedAt, viewsAt, percentAt] = [
    "creatorContentType",
    "engagedViews",
    "views",
    "averageViewPercentage",
  ].map(column);

  const rows = report.rows ?? [];
  const total = (at: number) => rows.reduce((sum, row) => sum + Number(row[at]), 0);
  // Engaged views have been counted the same way throughout, while plain views were
  // redefined in 2025 and 2026. Plain views only stand in where engaged views are missing.
  const countAt = total(engagedAt) > 0 ? engagedAt : viewsAt;
  const views = total(countAt);
  if (views === 0) return null;

  const viewsByKind = new Map<string, number>();
  for (const row of rows) {
    const kind = String(row[kindAt]);
    viewsByKind.set(kind, (viewsByKind.get(kind) ?? 0) + Number(row[countAt]));
  }
  const [mainKind] = [...viewsByKind].sort((a, b) => b[1] - a[1])[0];
  const weighted = rows.reduce((sum, row) => sum + Number(row[percentAt]) * Number(row[countAt]), 0);

  return {
    views,
    averagePercentViewed: Math.round((weighted / views) * 10) / 10,
    kind: KINDS[mainKind] ?? null,
  };
}
