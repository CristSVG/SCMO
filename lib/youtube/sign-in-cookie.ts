/** Carries what went wrong back to the YouTube page, so no message has to travel in the address. */
export const PROBLEM_COOKIE = "youtube_problem";

/** Holds the secrets for one sign-in attempt between leaving for Google and coming back. */
export const SIGN_IN_COOKIE = "youtube_sign_in";

export const SIGN_IN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/youtube",
  maxAge: 600,
} as const;
