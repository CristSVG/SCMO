import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { CredentialsError } from "@anthropic-ai/sdk/error";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { Channel } from "@/lib/db";
import {
  formatMultiple,
  groupByHookStyle,
  groupByTopic,
  scoreVideos,
  type Group,
} from "@/lib/insights";
import { type Suggestions, SuggestionsSchema } from "@/lib/suggestions";
import { FORMAT_LABEL, HOOK_STYLE_LABEL, type Format, type Video } from "@/lib/video";

const MODEL = "claude-opus-5-6";

const SYSTEM = `You help one creator get more people to click on, keep watching and share their videos.

Recommendation systems show a video to a small group first and widen it when people choose it, keep watching and share it. So judge every suggestion by what a real viewer would do in that moment. Hashtags and keywords are minor.

By format:
- YouTube video: the title and thumbnail win the click together, so they should add to each other and not repeat the same words. The first 30 seconds must confirm the promise the title made. Keep titles under about 60 characters so phones don't cut them off.
- YouTube Short: people are swiping, so the first one or two seconds decide it. Start on the most interesting moment, with no greeting or setup. Aim for people to finish and rewatch. The title is secondary.
- Instagram Reel: the same first seconds matter, many people watch without sound, so the on-screen text must work alone. Reels spread when people send them to a friend, so give a reason to share. Each title is the text on the cover image.

Rules:
- Use only facts in the idea. If a hook needs a number, result or detail the creator hasn't given, put a blank in square brackets, such as [how many days it took].
- Every title and hook must be a promise the video keeps. Misleading ones lose viewers early and hurt the video.
- Write the way the creator talks. Use plain, specific words. No emojis.
- If their past results are given, lean on what has worked for them and say so in the "why". Treat anything based on fewer than six videos as a hint. If no results are given, never imply you have seen any.
- Write in the language the idea is written in.`;

function describeGroup(label: string, group: Group<string>): string {
  const retention =
    group.medianPercentViewed === null
      ? ""
      : `, ${Math.round(group.medianPercentViewed)}% average viewed`;
  return `- ${label}: ${formatMultiple(group.medianMultiple)} their usual views${retention} (${group.videos.length} videos)`;
}

/** What this creator's own results say, limited to groups with enough videos to mean something. */
export function describeResults(videos: Video[], format: Format): string {
  const scored = scoreVideos(videos).filter((video) => video.format === format);
  const styles = groupByHookStyle(scored).filter((group) => group.strength !== "too_few");
  const topics = groupByTopic(scored).filter((group) => group.strength !== "too_few");
  const ranked = [...scored].sort((a, b) => b.multiple - a.multiple);
  const examples = ranked.length >= 6 ? [...ranked.slice(0, 3), ...ranked.slice(-3)] : ranked;

  if (scored.length === 0) return "No results yet for this format.";
  return [
    styles.length > 0 && "Opening styles:",
    ...styles.map((group) => describeGroup(HOOK_STYLE_LABEL[group.key], group)),
    topics.length > 0 && "Topics:",
    ...topics.map((group) => describeGroup(group.key, group)),
    "Best and worst individual videos:",
    ...examples.map(
      (video) =>
        `- ${formatMultiple(video.multiple)} usual: "${video.title}"${video.hook && `, opening: "${video.hook}"`}`,
    ),
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildPrompt(
  format: Format,
  idea: string,
  channel: Channel,
  videos: Video[],
): string {
  return `<channel>
About: ${channel.about || "Not given"}
Audience: ${channel.audience || "Not given"}
How they talk: ${channel.voice || "Not given"}
</channel>

<past_results>
${describeResults(videos, format)}
</past_results>

<format>${FORMAT_LABEL[format]}</format>

<idea>
${idea}
</idea>

Give suggestions for this idea in the format above.`;
}

/** Carries a message that is safe and useful to show the person using the app. */
export class CoachError extends Error {}

const SETUP_HELP =
  "Suggestions need a Claude API key. Copy .env.example to .env.local, add your key, and restart the app. Everything else works without one.";

const INCOMPLETE = "The suggestions came back incomplete. Try again.";

function toCoachError(error: unknown): unknown {
  if (error instanceof CredentialsError || error instanceof Anthropic.AuthenticationError)
    return new CoachError(SETUP_HELP);
  if (error instanceof Anthropic.PermissionDeniedError)
    return new CoachError("Your Claude API key isn't allowed to use this model. Check the key's access in the Claude Console.");
  if (error instanceof Anthropic.RateLimitError)
    return new CoachError("Claude is limiting requests from your key. Wait a minute, then try again.");
  if (error instanceof Anthropic.APIConnectionError)
    return new CoachError("Couldn't reach Claude. Check your internet connection, then try again.");
  if (error instanceof Anthropic.BadRequestError)
    return new CoachError(`Claude rejected the request: ${error.message}`);
  if (error instanceof Anthropic.APIError)
    return new CoachError("Claude had a problem on its side. Try again in a moment.");
  // The SDK throws its base error when the reply is cut short and can't be read.
  if (error instanceof Anthropic.AnthropicError) return new CoachError(INCOMPLETE);
  return error;
}

export async function suggest(
  format: Format,
  idea: string,
  channel: Channel,
  videos: Video[],
): Promise<Suggestions> {
  try {
    const response = await new Anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      // If a safety check wrongly declines the request, the API retries it on another model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium", format: betaZodOutputFormat(SuggestionsSchema) },
      messages: [{ role: "user", content: buildPrompt(format, idea, channel, videos) }],
    });
    if (response.stop_reason === "refusal")
      throw new CoachError("Claude declined to work on this idea. Try describing it differently.");
    if (response.stop_reason !== "end_turn" || !response.parsed_output)
      throw new CoachError(INCOMPLETE);
    return response.parsed_output;
  } catch (error) {
    throw toCoachError(error);
  }
}
