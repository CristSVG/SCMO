import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { databaseFile } from "@/lib/db";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
];

/** Carries a message that is safe and useful to show the person using the app. */
export class YoutubeError extends Error {}

const ConnectionSchema = z.object({
  refreshToken: z.string(),
  lastSyncedAt: z.string().nullable(),
});
type Connection = z.infer<typeof ConnectionSchema>;

// Kept out of the database so copying that file as a backup doesn't copy the sign-in too.
const connectionFile = () => path.join(path.dirname(databaseFile()), "youtube-connection.json");

export function getConnection(): Connection | null {
  try {
    return ConnectionSchema.parse(JSON.parse(readFileSync(connectionFile(), "utf8")));
  } catch {
    // Missing or unreadable both mean the same thing to the person: connect again.
    return null;
  }
}

function saveConnection(connection: Connection): void {
  mkdirSync(path.dirname(connectionFile()), { recursive: true });
  writeFileSync(connectionFile(), JSON.stringify(connection), { mode: 0o600 });
}

export function markSynced(): void {
  const connection = getConnection();
  if (connection) saveConnection({ ...connection, lastSyncedAt: new Date().toISOString() });
}

function credentials(): { id: string; secret: string } | null {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
}

export const isConfigured = (): boolean => credentials() !== null;

function requireCredentials() {
  const found = credentials();
  if (!found) throw new YoutubeError("Add your Google client ID and secret first, then restart the app.");
  return found;
}

/** Where Google sends people back to. Google only allows plain http for this computer's own addresses. */
export function callbackAddress(host: string | null): string {
  if (!host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))
    throw new YoutubeError("Open the app at http://localhost:3000 to connect YouTube.");
  return `http://${host}/youtube/callback`;
}

export type SignInAttempt = { state: string; verifier: string };

export function startSignIn(redirectUri: string): { address: string; attempt: SignInAttempt } {
  const attempt = {
    state: randomBytes(24).toString("base64url"),
    verifier: randomBytes(48).toString("base64url"),
  };
  const address = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  address.search = new URLSearchParams({
    client_id: requireCredentials().id,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPES.join(" "),
    state: attempt.state,
    code_challenge: createHash("sha256").update(attempt.verifier).digest("base64url"),
    code_challenge_method: "S256",
    access_type: "offline",
    // Without this, Google leaves out the long-lived token when someone connects a second time.
    prompt: "consent",
  }).toString();
  return { address: address.toString(), attempt };
}

const TokenSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  scope: z.string().default(""),
});
const TokenErrorSchema = z.object({ error: z.string() });

export const UNREACHABLE = "Couldn't reach Google. Check your internet connection, then try again.";

async function requestToken(fields: Record<string, string>) {
  const { id, secret } = requireCredentials();
  let response: Response;
  try {
    response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ client_id: id, client_secret: secret, ...fields }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new YoutubeError(UNREACHABLE);
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return TokenSchema.parse(body);

  const reason = TokenErrorSchema.safeParse(body).data?.error;
  if (reason === "invalid_client")
    throw new YoutubeError("Google didn't accept the client ID or secret. Check both in .env.local, then restart the app.");
  // For a code this only means it ran out. For a saved sign-in it means Google has cancelled it.
  if (reason === "invalid_grant" && fields.grant_type === "refresh_token") {
    rmSync(connectionFile(), { force: true });
    throw new YoutubeError("Your YouTube sign-in has ended. Connect again to keep importing.");
  }
  throw new YoutubeError("Google couldn't complete the sign-in. Try again in a moment.");
}

export async function finishSignIn(code: string, verifier: string, redirectUri: string): Promise<void> {
  const token = await requestToken({
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
  });
  const granted = token.scope.split(" ");
  if (!SCOPES.every((scope) => granted.includes(scope)))
    throw new YoutubeError("Both permissions are needed: one lists your videos, the other reads their stats. Connect again and tick both boxes.");
  if (!token.refresh_token)
    throw new YoutubeError("Google didn't complete the sign-in. Connect again.");
  saveConnection({ refreshToken: token.refresh_token, lastSyncedAt: null });
}

export async function getAccessToken(): Promise<string> {
  const connection = getConnection();
  if (!connection) throw new YoutubeError("Connect YouTube first.");
  const token = await requestToken({
    grant_type: "refresh_token",
    refresh_token: connection.refreshToken,
  });
  return token.access_token;
}

/** Forgets the sign-in here and asks Google to cancel it. Returns whether Google confirmed. */
export async function disconnect(): Promise<boolean> {
  const connection = getConnection();
  rmSync(connectionFile(), { force: true });
  if (!connection) return true;
  try {
    const response = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      body: new URLSearchParams({ token: connection.refreshToken }),
      signal: AbortSignal.timeout(20_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
