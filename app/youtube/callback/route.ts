import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { callbackAddress, finishSignIn, YoutubeError } from "@/lib/youtube/connection";
import { PROBLEM_COOKIE, SIGN_IN_COOKIE, SIGN_IN_COOKIE_OPTIONS } from "@/lib/youtube/sign-in-cookie";

const AttemptSchema = z.object({ state: z.string().min(1), verifier: z.string().min(1) });

function readAttempt(request: NextRequest) {
  try {
    return AttemptSchema.parse(JSON.parse(request.cookies.get(SIGN_IN_COOKIE)?.value ?? ""));
  } catch {
    return null;
  }
}

async function finish(request: NextRequest): Promise<{ problem: string | null }> {
  const query = request.nextUrl.searchParams;
  const attempt = readAttempt(request);
  if (!attempt || query.get("state") !== attempt.state)
    return { problem: "That sign-in expired. Connect again." };
  if (query.get("error") === "access_denied") return { problem: "You didn't allow access, so nothing was connected." };
  const code = query.get("code");
  if (!code) return { problem: "Google couldn't complete the sign-in. Try again in a moment." };
  try {
    await finishSignIn(code, attempt.verifier, callbackAddress(request.headers.get("host")));
    return { problem: null };
  } catch (error) {
    if (error instanceof YoutubeError) return { problem: error.message };
    throw error;
  }
}

export async function GET(request: NextRequest) {
  const { problem } = await finish(request);
  // A relative address keeps people on the same host they started from.
  const response = new NextResponse(null, {
    status: 303,
    headers: { location: problem ? "/youtube?failed=1" : "/youtube" },
  });
  if (problem) response.cookies.set(PROBLEM_COOKIE, problem, { ...SIGN_IN_COOKIE_OPTIONS, maxAge: 60 });
  response.cookies.set(SIGN_IN_COOKIE, "", { ...SIGN_IN_COOKIE_OPTIONS, maxAge: 0 });
  return response;
}
