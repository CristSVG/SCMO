import "server-only";
import { createVideo, listVideos, updateVideo } from "@/lib/db";
import { listUploads, measure, type Upload } from "@/lib/youtube/api";
import { getAccessToken, markSynced } from "@/lib/youtube/connection";
import { firstWeek } from "@/lib/youtube/first-week";
import { findMatch, mergeUpload } from "@/lib/youtube/match";

export type SyncResult = { added: number; measured: number; tooNew: number };

const REQUESTS_AT_ONCE = 5;

async function run(): Promise<SyncResult> {
  const token = await getAccessToken();
  const uploads = await listUploads(token);
  const result: SyncResult = { added: 0, measured: 0, tooNew: 0 };
  const now = new Date();

  // Each video is saved as soon as it's ready, so if Google stops answering halfway
  // the next import carries on from there.
  const save = async (upload: Upload) => {
    const alreadyMeasured = findMatch(upload, listVideos())?.statsFromYoutube ?? false;
    const week = firstWeek(upload.publishedAt, now);
    const measured =
      week.settled && !alreadyMeasured ? await measure(token, upload.youtubeId, week) : null;
    if (measured?.kind === "live") return;

    // Looked up again because other uploads were saved while this one waited.
    const saved = findMatch(upload, listVideos());
    const video = mergeUpload(upload, saved, measured);
    if (saved) updateVideo(saved.id, video);
    else createVideo(video);

    if (!saved) result.added += 1;
    if (measured) result.measured += 1;
    if (!week.settled) result.tooNew += 1;
  };

  const waiting = uploads.values();
  const worker = async () => {
    for (const upload of waiting) await save(upload);
  };
  await Promise.all(Array.from({ length: REQUESTS_AT_ONCE }, worker));
  markSynced();
  return result;
}

const holder = globalThis as typeof globalThis & { youtubeSync?: Promise<SyncResult> };

/** Joins an import that's already running instead of starting a second one. */
export function syncYoutube(): Promise<SyncResult> {
  return (holder.youtubeSync ??= run().finally(() => {
    holder.youtubeSync = undefined;
  }));
}
