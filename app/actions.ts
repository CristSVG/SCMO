"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CoachError, suggest } from "@/lib/coach";
import {
  createDraft,
  createVideo,
  deleteVideo,
  findVideoByYoutubeId,
  getChannel,
  getDraft,
  getVideo,
  listVideos,
  saveChannel,
  setHookStyle,
  updateVideo,
} from "@/lib/db";
import { FORMATS, HOOK_STYLES, type VideoInput } from "@/lib/video";
import {
  EMPTY_VIDEO_FORM,
  parseVideoForm,
  type VideoFormErrors,
  type VideoFormValues,
} from "@/lib/video-form";
import { callbackAddress, disconnect, startSignIn, YoutubeError } from "@/lib/youtube/connection";
import { isUntouchedImport } from "@/lib/youtube/match";
import { SIGN_IN_COOKIE, SIGN_IN_COOKIE_OPTIONS } from "@/lib/youtube/sign-in-cookie";
import { syncYoutube } from "@/lib/youtube/sync";

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

export type IdeaState = { format: string; idea: string; error: string | null };

const IdeaSchema = z.object({
  format: z.enum(FORMATS, "Choose where this video goes."),
  idea: z
    .string()
    .trim()
    .min(15, "Add a little more: what happens in the video, and who it's for.")
    .max(20000, "That's too long. Keep it under 20,000 characters."),
});

export async function getSuggestions(_: IdeaState, form: FormData): Promise<IdeaState> {
  const typed = { format: text(form, "format"), idea: text(form, "idea") };
  const parsed = IdeaSchema.safeParse(typed);
  if (!parsed.success) return { ...typed, error: parsed.error.issues[0].message };

  const { format, idea } = parsed.data;
  let draftId: number;
  try {
    const suggestions = await suggest(format, idea, getChannel(), listVideos());
    draftId = createDraft(format, idea, suggestions);
  } catch (error) {
    if (error instanceof CoachError) return { ...typed, error: error.message };
    throw error;
  }
  redirect(`/ideas/${draftId}`);
}

export async function planVideo(draftId: number, form: FormData): Promise<void> {
  const draft = getDraft(draftId);
  const hook = draft?.suggestions.hooks[Number(text(form, "hook"))];
  const title = draft?.suggestions.titles[Number(text(form, "title"))];
  if (!draft || !hook || !title) throw new Error("That suggestion no longer exists.");

  const id = createVideo({
    draftId: draft.id,
    format: draft.format,
    source: "app",
    title: title.text,
    hook: hook.spoken,
    hookStyle: hook.style,
    topic: "",
    lengthSeconds: null,
    postedOn: null,
    viewsAt7Days: null,
    averagePercentViewed: null,
    youtubeId: null,
    statsFromYoutube: false,
  });
  redirect(`/videos/${id}`);
}

export type VideoFormState = { values: VideoFormValues; errors: VideoFormErrors };

function readVideoForm(form: FormData): VideoFormValues {
  const values = { ...EMPTY_VIDEO_FORM };
  for (const name of Object.keys(values) as (keyof VideoFormValues)[]) values[name] = text(form, name);
  return values;
}

export async function saveVideo(
  id: number | null,
  _: VideoFormState,
  form: FormData,
): Promise<VideoFormState> {
  const values = readVideoForm(form);
  const parsed = parseVideoForm(values);
  if (!parsed.ok) return { values, errors: parsed.errors };

  const existing = id === null ? null : getVideo(id);
  if (id !== null && !existing) throw new Error("That video no longer exists.");

  const { youtubeId } = parsed.video;
  const linkUnchanged = youtubeId !== null && youtubeId === existing?.youtubeId;
  let video: VideoInput = {
    ...parsed.video,
    draftId: existing?.draftId ?? null,
    statsFromYoutube: linkUnchanged && existing.statsFromYoutube,
  };

  // Linking a planned video to one that was already imported joins the two.
  const linked = youtubeId === null || linkUnchanged ? null : findVideoByYoutubeId(youtubeId);
  if (linked) {
    if (!isUntouchedImport(linked))
      return { values, errors: { youtubeLink: `"${linked.title}" already uses this link.` } };
    if (linked.statsFromYoutube) {
      const { format, postedOn, viewsAt7Days, averagePercentViewed, statsFromYoutube } = linked;
      video = { ...video, format, postedOn, viewsAt7Days, averagePercentViewed, statsFromYoutube };
    }
    video.lengthSeconds ??= linked.lengthSeconds;
    deleteVideo(linked.id);
  }

  if (id === null) createVideo(video);
  else updateVideo(id, video);
  redirect("/videos");
}

export async function chooseHookStyle(id: number, value: string): Promise<void> {
  setHookStyle(id, HOOK_STYLES.find((style) => style === value) ?? null);
  revalidatePath("/", "layout");
}

export async function removeVideo(id: number): Promise<void> {
  deleteVideo(id);
  redirect("/videos");
}

export type ChannelState = { about: string; audience: string; voice: string; status: string };

export async function updateChannel(_: ChannelState, form: FormData): Promise<ChannelState> {
  const field = (name: string) => text(form, name).trim().slice(0, 3000);
  const channel = { about: field("about"), audience: field("audience"), voice: field("voice") };
  saveChannel(channel);
  return { ...channel, status: "Saved. New suggestions will use this." };
}

export type YoutubeState = { message: string; error: string | null };

export async function connectYoutube(): Promise<YoutubeState> {
  let address: string;
  try {
    const signIn = startSignIn(callbackAddress((await headers()).get("host")));
    (await cookies()).set(SIGN_IN_COOKIE, JSON.stringify(signIn.attempt), SIGN_IN_COOKIE_OPTIONS);
    address = signIn.address;
  } catch (error) {
    if (error instanceof YoutubeError) return { message: "", error: error.message };
    throw error;
  }
  redirect(address);
}

const countVideos = (count: number) => `${count} ${count === 1 ? "video" : "videos"}`;

export async function importFromYoutube(): Promise<YoutubeState> {
  try {
    const { added, measured, tooNew } = await syncYoutube();
    const parts = [
      added > 0 && `Added ${countVideos(added)}.`,
      measured > 0 && `Filled in first-week stats for ${countVideos(measured)}.`,
      added + measured === 0 && "Everything is up to date.",
      tooNew > 0 &&
        `${countVideos(tooNew)} ${tooNew === 1 ? "is" : "are"} too new for first-week stats.`,
    ];
    return { message: parts.filter(Boolean).join(" "), error: null };
  } catch (error) {
    if (error instanceof YoutubeError) return { message: "", error: error.message };
    throw error;
  } finally {
    // Also after a failure, because videos saved before it stay saved.
    revalidatePath("/", "layout");
  }
}

export async function disconnectYoutube(): Promise<YoutubeState> {
  const confirmed = await disconnect();
  revalidatePath("/", "layout");
  return {
    message: confirmed
      ? "Disconnected. Your videos and their stats are still here."
      : "Disconnected here, but Google didn't confirm. Remove the app's access at myaccount.google.com/connections.",
    error: null,
  };
}
