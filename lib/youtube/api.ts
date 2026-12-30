import "server-only";
import { z } from "zod";
import { UNREACHABLE, YoutubeError } from "@/lib/youtube/connection";
import { type FirstWeek, type Measurement, parseDuration, summarize } from "@/lib/youtube/first-week";

/** Older uploads say little about what works on the channel today. */
export const MAX_UPLOADS = 100;
const PAGE_SIZE = 50;
const LONGEST_SHORT_SECONDS = 180;

const ErrorSchema = z.object({
  error: z.object({
    errors: z.array(z.object({ reason: z.string() })).default([]),
    details: z.array(z.object({ reason: z.string().optional() })).default([]),
  }),
});

function explain(status: number, body: unknown): string {
  const error = ErrorSchema.safeParse(body).data?.error;
  const reasons = [...(error?.errors ?? []), ...(error?.details ?? [])].map(({ reason }) => reason);
  if (reasons.includes("accessNotConfigured") || reasons.includes("SERVICE_DISABLED"))
    return "Turn on both YouTube APIs for your Google project (step 2 on the YouTube page). It can take a few minutes to start working.";
  if (reasons.includes("quotaExceeded") || reasons.includes("dailyLimitExceeded"))
    return "You've reached Google's daily limit. Try again tomorrow.";
  if (status === 429 || reasons.includes("rateLimitExceeded") || reasons.includes("userRateLimitExceeded"))
    return "Google asked the app to slow down. Wait a minute, then try again.";
  if (status === 401 || status === 403)
    return "Google wouldn't share this channel's data. Connect again with the account that owns the channel.";
  return "YouTube had a problem on its side. Try again in a moment.";
}

async function get<T>(
  token: string,
  address: string,
  query: Record<string, string>,
  schema: z.ZodType<T>,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${address}?${new URLSearchParams(query)}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new YoutubeError(UNREACHABLE);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new YoutubeError(explain(response.status, body));
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new YoutubeError("YouTube sent back something the app couldn't read. Try again later.");
  return parsed.data;
}

const DATA_API = "https://www.googleapis.com/youtube/v3";

const ChannelsSchema = z.object({
  items: z
    .array(z.object({ contentDetails: z.object({ relatedPlaylists: z.object({ uploads: z.string() }) }) }))
    .default([]),
});
const PlaylistSchema = z.object({
  items: z.array(z.object({ contentDetails: z.object({ videoId: z.string() }) })).default([]),
  nextPageToken: z.string().optional(),
});
const VideosSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string(),
        snippet: z.object({
          title: z.string(),
          publishedAt: z.string(),
          liveBroadcastContent: z.string().default("none"),
        }),
        contentDetails: z.object({ duration: z.string().optional() }),
        status: z.object({ privacyStatus: z.string() }),
        player: z
          .object({ embedWidth: z.coerce.number().optional(), embedHeight: z.coerce.number().optional() })
          .default({}),
      }),
    )
    .default([]),
});

export type Upload = {
  youtubeId: string;
  title: string;
  publishedAt: string;
  lengthSeconds: number | null;
  /** Judged by shape and length. YouTube's own answer replaces it once there are stats. */
  likelyFormat: "long" | "short";
};

/** The channel's newest public videos, leaving out live streams that are upcoming or running. */
export async function listUploads(token: string): Promise<Upload[]> {
  const channels = await get(
    token,
    `${DATA_API}/channels`,
    { part: "contentDetails", mine: "true" },
    ChannelsSchema,
  );
  const playlistId = channels.items[0]?.contentDetails.relatedPlaylists.uploads;
  if (!playlistId)
    throw new YoutubeError("This Google account has no YouTube channel. Connect the account that owns yours.");

  const uploads: Upload[] = [];
  let pageToken: string | undefined;
  for (let seen = 0; seen < MAX_UPLOADS; seen += PAGE_SIZE) {
    const page = await get(
      token,
      `${DATA_API}/playlistItems`,
      {
        part: "contentDetails",
        playlistId,
        maxResults: String(PAGE_SIZE),
        ...(pageToken && { pageToken }),
      },
      PlaylistSchema,
    );
    if (page.items.length > 0) {
      const { items } = await get(
        token,
        `${DATA_API}/videos`,
        {
          part: "snippet,contentDetails,status,player",
          id: page.items.map((item) => item.contentDetails.videoId).join(","),
          maxResults: String(PAGE_SIZE),
          // Asking for a height is what makes YouTube return the video's shape.
          maxHeight: "720",
        },
        VideosSchema,
      );
      for (const { id, snippet, contentDetails, status, player } of items) {
        if (status.privacyStatus !== "public" || snippet.liveBroadcastContent !== "none") continue;
        const lengthSeconds = parseDuration(contentDetails.duration ?? "");
        const { embedWidth = 16, embedHeight = 9 } = player;
        const isShort =
          lengthSeconds !== null && lengthSeconds <= LONGEST_SHORT_SECONDS && embedHeight >= embedWidth;
        uploads.push({
          youtubeId: id,
          title: snippet.title,
          publishedAt: snippet.publishedAt,
          lengthSeconds,
          likelyFormat: isShort ? "short" : "long",
        });
      }
    }
    pageToken = page.nextPageToken;
    if (!pageToken) break;
  }
  return uploads;
}

const ReportSchema = z.object({
  columnHeaders: z.array(z.object({ name: z.string() })),
  rows: z.array(z.array(z.union([z.string(), z.number()]))).optional(),
});

export async function measure(
  token: string,
  youtubeId: string,
  { startDate, endDate }: FirstWeek,
): Promise<Measurement | null> {
  const report = await get(
    token,
    "https://youtubeanalytics.googleapis.com/v2/reports",
    {
      ids: "channel==MINE",
      startDate,
      endDate,
      dimensions: "day,creatorContentType",
      metrics: "engagedViews,views,averageViewPercentage",
      filters: `video==${youtubeId}`,
    },
    ReportSchema,
  );
  return summarize(report);
}
