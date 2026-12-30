"use client";

import { useActionState } from "react";
import { type ChannelState, updateChannel } from "@/app/actions";

const FIELDS = [
  {
    name: "about",
    label: "What your channel is about",
    hint: "The subject, and what makes your take on it different.",
  },
  {
    name: "audience",
    label: "Who you want watching",
    hint: "What they already know, what they struggle with, what they enjoy.",
  },
  {
    name: "voice",
    label: "How you talk",
    hint: "Paste a few lines from a video you like, or describe your style.",
  },
] as const;

export function ChannelForm({ initial }: { initial: Omit<ChannelState, "status"> }) {
  const [state, submit, pending] = useActionState(updateChannel, { ...initial, status: "" });
  return (
    <form action={submit} className="stack" style={{ gap: "var(--space-6)", maxWidth: "44rem" }}>
      {FIELDS.map(({ name, label, hint }) => (
        <div key={name} className="field">
          <label htmlFor={name}>{label}</label>
          <textarea
            id={name}
            name={name}
            rows={4}
            maxLength={3000}
            className="input"
            defaultValue={state[name]}
            aria-describedby={`${name}-hint`}
          />
          <p id={`${name}-hint`} className="hint">
            {hint}
          </p>
        </div>
      ))}
      <div className="button-row">
        <button type="submit" className="button" disabled={pending}>
          {pending ? "Saving" : "Save channel"}
        </button>
        <p role="status">{pending ? "" : state.status}</p>
      </div>
    </form>
  );
}
