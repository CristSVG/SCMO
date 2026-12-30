"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import {
  connectYoutube,
  disconnectYoutube,
  importFromYoutube,
  type YoutubeState,
} from "@/app/actions";

const ACTIONS = {
  connect: connectYoutube,
  import: importFromYoutube,
  disconnect: disconnectYoutube,
};
type ActionName = keyof typeof ACTIONS;

type Props = {
  connected: boolean;
  /** Full controls belong on the YouTube page. Elsewhere, connecting is a link to that page. */
  compact?: boolean;
};

/** One component for every state, so a message outlives the button that caused it. */
export function YoutubeControls({ connected, compact = false }: Props) {
  const [state, run, pending] = useActionState(
    (_: YoutubeState, name: ActionName) => ACTIONS[name](),
    { message: "", error: null },
  );

  const button = (name: ActionName, label: string, quiet = false) => (
    <button
      type="button"
      className={`button${quiet ? " button-quiet" : ""}`}
      disabled={pending}
      onClick={() => startTransition(() => run(name))}
    >
      {label}
    </button>
  );

  return (
    <div className="youtube-controls">
      <div className="button-row">
        {connected && button("import", "Import from YouTube")}
        {connected && !compact && button("disconnect", "Disconnect", true)}
        {!connected && !compact && button("connect", "Connect YouTube")}
        {!connected && compact && (
          <Link href="/youtube" className="button">
            Import from YouTube
          </Link>
        )}
      </div>
      <p role="status">{pending ? "Working with Google. This can take a minute." : state.message}</p>
      {state.error && !pending && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
    </div>
  );
}
