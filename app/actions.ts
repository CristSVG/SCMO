"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { CoachError, suggest } from "@/lib/coach";
import {
  createDraft,
  createVideo,
  deleteVideo,
  getChannel,
  getDraft,
  getVideo,
  listVideos,
  saveChannel,
  updateVideo,
} from "@/lib/db";
import { FORMATS } from "@/lib/video";
import {
  EMPTY_VIDEO_FORM,
  parseVideoForm,
  type VideoFormErrors,
  type VideoFormValues,
} from "@/lib/video-form";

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

  if (id === null) {
    createVideo({ ...parsed.video, draftId: null });
  } else {
    const existing = getVideo(id);
    if (!existing) throw new Error("That video no longer exists.");
    updateVideo(id, { ...parsed.video, draftId: existing.draftId });
  }
  redirect("/videos");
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
