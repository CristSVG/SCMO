import { z } from "zod";
import { FORMATS, HOOK_STYLES, SOURCES, type Video, type VideoInput } from "@/lib/video";

/** What the form holds as typed, so a rejected form keeps the person's text. */
export type VideoFormValues = Record<
  | "format"
  | "source"
  | "title"
  | "hook"
  | "hookStyle"
  | "topic"
  | "length"
  | "postedOn"
  | "viewsAt7Days"
  | "averagePercentViewed",
  string
>;

export type VideoFormErrors = Partial<Record<keyof VideoFormValues, string>>;

export const EMPTY_VIDEO_FORM: VideoFormValues = {
  format: "",
  source: "own",
  title: "",
  hook: "",
  hookStyle: "",
  topic: "",
  length: "",
  postedOn: "",
  viewsAt7Days: "",
  averagePercentViewed: "",
};

/** Accepts "45" (seconds), "0:45" and "12:30". Returns null for anything else. */
export function parseLength(text: string): number | null {
  const match = /^(?:(\d{1,3}):([0-5]\d)|(\d{1,5}))$/.exec(text.trim());
  if (!match) return null;
  const seconds = match[3] ? Number(match[3]) : Number(match[1]) * 60 + Number(match[2]);
  return seconds > 0 ? seconds : null;
}

export function formatLength(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** People paste numbers as "12,400" or "12 400" from the platform's own stats. */
const digits = (text: string) => text.replace(/[\s,]/g, "");

const optional = <T>(parse: z.ZodType<T, string>) =>
  z.string().trim().transform((text, context): T | null => {
    if (text === "") return null;
    const result = parse.safeParse(text);
    if (result.success) return result.data;
    context.addIssue({ code: "custom", message: result.error.issues[0].message });
    return z.NEVER;
  });

const VideoFormSchema = z.object({
  format: z.enum(FORMATS, "Choose where this video goes."),
  source: z.enum(SOURCES, "Choose who came up with the opening."),
  title: z.string().trim().min(1, "Enter the title.").max(300, "Keep this under 300 characters."),
  hook: z.string().trim().max(2000, "Keep this under 2,000 characters."),
  hookStyle: z.enum(HOOK_STYLES, "Choose the closest opening style."),
  topic: z.string().trim().max(80, "Keep the topic under 80 characters."),
  length: optional(
    z.string().transform((text, context) => {
      const seconds = parseLength(text);
      if (seconds !== null) return seconds;
      context.addIssue({ code: "custom", message: "Enter the length like 0:45 or 12:30." });
      return z.NEVER;
    }),
  ),
  postedOn: optional(z.iso.date("Enter a full date.")),
  viewsAt7Days: optional(
    z
      .string()
      .transform(digits)
      .pipe(z.string().regex(/^\d{1,12}$/, "Enter a whole number, such as 12400."))
      .transform(Number),
  ),
  averagePercentViewed: optional(
    z
      .string()
      .transform((text) => text.replace(/\s*%$/, "").replace(",", "."))
      .pipe(z.string().regex(/^\d{1,4}(\.\d+)?$/, "Enter a percentage, such as 62."))
      .transform(Number)
      .pipe(z.number().max(1000, "That looks too high. Enter a percentage, such as 62.")),
  ),
}).superRefine((video, context) => {
  if (video.viewsAt7Days !== null && video.postedOn === null)
    context.addIssue({
      code: "custom",
      path: ["postedOn"],
      message: "Add the date you posted it, so its views can be counted.",
    });
});

export type ParsedVideoForm =
  | { ok: true; video: Omit<VideoInput, "draftId"> }
  | { ok: false; errors: VideoFormErrors };

export function parseVideoForm(values: VideoFormValues): ParsedVideoForm {
  const result = VideoFormSchema.safeParse(values);
  if (!result.success) {
    const errors: VideoFormErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof VideoFormValues;
      errors[field] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const { length, ...video } = result.data;
  return { ok: true, video: { ...video, lengthSeconds: length } };
}

export function toFormValues(video: Video): VideoFormValues {
  return {
    format: video.format,
    source: video.source,
    title: video.title,
    hook: video.hook,
    hookStyle: video.hookStyle,
    topic: video.topic,
    length: video.lengthSeconds === null ? "" : formatLength(video.lengthSeconds),
    postedOn: video.postedOn ?? "",
    viewsAt7Days: video.viewsAt7Days?.toString() ?? "",
    averagePercentViewed: video.averagePercentViewed?.toString() ?? "",
  };
}
