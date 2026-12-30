import type { Metadata } from "next";
import { cookies } from "next/headers";
import { YoutubeControls } from "@/components/youtube-controls";
import { MAX_UPLOADS } from "@/lib/youtube/api";
import { getConnection, isConfigured } from "@/lib/youtube/connection";
import { PROBLEM_COOKIE } from "@/lib/youtube/sign-in-cookie";

export const metadata: Metadata = { title: "YouTube" };

const times = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

function SetupSteps() {
  return (
    <div className="stack">
      <p>Use the Google account that owns your channel throughout.</p>
      <ol className="steps">
        <li>
          Open Google&apos;s{" "}
          <a href="https://console.cloud.google.com/auth/overview/personal" target="_blank" rel="noreferrer">
            Personal mode page
          </a>
          . Create a new project, choose <strong>Desktop app</strong>, accept the terms and
          continue. Keep the client ID and client secret it shows you, because the secret
          can&apos;t be viewed again.
        </li>
        <li>
          Turn on both of these for that same project:
          <ul>
            <li>
              <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">
                YouTube Data API v3
              </a>
            </li>
            <li>
              <a href="https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com" target="_blank" rel="noreferrer">
                YouTube Analytics API
              </a>
            </li>
          </ul>
        </li>
        <li>
          In the app&apos;s folder, add the two values to <code>.env.local</code> as{" "}
          <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code>. Restart the app and
          come back here.
        </li>
      </ol>
    </div>
  );
}

export default async function YoutubePage({
  searchParams,
}: {
  searchParams: Promise<{ failed?: string }>;
}) {
  const connection = getConnection();
  const { failed } = await searchParams;
  const problem = failed ? (await cookies()).get(PROBLEM_COOKIE)?.value : undefined;

  return (
    <div className="sections">
      <div className="page-intro">
        <h1>YouTube</h1>
        <p className="soft">
          Import your newest {MAX_UPLOADS} public videos and Shorts, with each one&apos;s first-week
          views and percentage watched. The app can only read this. It can&apos;t post or change
          anything.
        </p>
      </div>

      {problem && !connection && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}

      {connection || isConfigured() ? (
        <section className="panel stack">
          <h2>{connection ? "YouTube is connected" : "Sign in with Google"}</h2>
          <p className="soft">
            {!connection
              ? "Use the account that owns your channel, and allow both permissions it asks for."
              : connection.lastSyncedAt
                ? `Last imported ${times.format(new Date(connection.lastSyncedAt))}.`
                : "Nothing imported yet."}
          </p>
          <YoutubeControls connected={connection !== null} />
          <details>
            <summary>Setup steps</summary>
            <SetupSteps />
          </details>
        </section>
      ) : (
        <section className="panel stack">
          <h2>Set up access once</h2>
          <SetupSteps />
        </section>
      )}

      <section className="stack">
        <h2>How views are counted</h2>
        <p>
          The app imports what YouTube calls engaged views: someone chose to play the video or kept
          watching past the first frame. YouTube has changed what a normal view means, so normal
          views would make newer videos look stronger than older ones. Expect lower numbers here
          than on your public page.
        </p>
        <p>
          Every video is counted over its first seven days, starting the day it went up. YouTube
          needs up to three more days to finish the numbers.
        </p>
        <p>
          If you already typed in views for one of these videos, the import replaces them, so every
          video is counted the same way. Your openings, topics and styles are never changed.
        </p>
      </section>
    </div>
  );
}
