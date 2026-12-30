export const FORMATS = ["long", "short", "reel"] as const;
export type Format = (typeof FORMATS)[number];

export const FORMAT_LABEL: Record<Format, string> = {
  long: "YouTube video",
  short: "YouTube Short",
  reel: "Instagram Reel",
};

export const HOOK_STYLES = [
  "result_first",
  "question",
  "bold_claim",
  "problem",
  "story",
  "open_loop",
  "mid_action",
  "list",
] as const;
export type HookStyle = (typeof HOOK_STYLES)[number];

export const HOOK_STYLE_LABEL: Record<HookStyle, string> = {
  result_first: "Show the result first",
  question: "Ask a question",
  bold_claim: "Make a bold claim",
  problem: "Name a problem",
  story: "Start a story",
  open_loop: "Tease something coming",
  mid_action: "Start mid-action",
  list: "Promise a list",
};

/** "app" means the viewer saw an opening or title this app suggested. */
export const SOURCES = ["app", "own"] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABEL: Record<Source, string> = {
  app: "Suggested by this app",
  own: "My own",
};

export type Video = {
  id: number;
  draftId: number | null;
  format: Format;
  source: Source;
  title: string;
  hook: string;
  /** Null for imported videos until someone says how they open. */
  hookStyle: HookStyle | null;
  topic: string;
  lengthSeconds: number | null;
  /** YYYY-MM-DD, or null while the video is still only planned. */
  postedOn: string | null;
  /** Views seven days after posting, so old and new videos compare fairly. */
  viewsAt7Days: number | null;
  /** Average percentage viewed. Can pass 100 when people rewatch. */
  averagePercentViewed: number | null;
  youtubeId: string | null;
  /** True once the first week's numbers came from YouTube, so they aren't fetched again. */
  statsFromYoutube: boolean;
  /** YYYY-MM-DD */
  createdOn: string;
};

export type VideoInput = Omit<Video, "id" | "createdOn">;
