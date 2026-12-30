import { z } from "zod";
import { HOOK_STYLES } from "@/lib/video";

export const SuggestionsSchema = z.object({
  appeal: z
    .string()
    .describe("One or two sentences: the strongest reason a stranger would watch this idea."),
  weakSpots: z
    .array(z.object({ problem: z.string(), fix: z.string() }))
    .describe("Two to four places this idea would lose viewers, each with a specific fix."),
  hooks: z
    .array(
      z.object({
        style: z.enum(HOOK_STYLES),
        spoken: z.string().describe("The exact words said at the start."),
        onScreen: z.string().describe("Text shown on screen, seven words at most."),
        firstShot: z.string().describe("What the viewer sees in the first frame."),
        why: z.string().describe("One sentence on why it would hold this audience."),
      }),
    )
    .describe("Exactly five openings, each in a different style."),
  titles: z
    .array(
      z.object({
        text: z.string(),
        thumbnailText: z.string().nullable().describe("Four words at most. Null for Shorts and Reels."),
        thumbnailImage: z.string().nullable().describe("What the thumbnail shows. Null for Shorts and Reels."),
        why: z.string(),
      }),
    )
    .describe("Exactly four titles that make clearly different promises."),
  beats: z
    .array(z.object({ time: z.string().describe('For example "0:00-0:03".'), what: z.string() }))
    .describe("The video from start to finish, showing what keeps people watching at each point."),
  caption: z.string().describe("Ready to paste as the description or caption, hashtags included."),
});

export type Suggestions = z.infer<typeof SuggestionsSchema>;
export type Hook = Suggestions["hooks"][number];
export type Title = Suggestions["titles"][number];
