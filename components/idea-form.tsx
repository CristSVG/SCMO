"use client";

import { type SubmitEvent, startTransition, useActionState, useState } from "react";
import { getSuggestions } from "@/app/actions";
import { FORMAT_LABEL, FORMATS } from "@/lib/video";

type Props = { initialFormat: string; initialIdea: string };

export function IdeaForm({ initialFormat, initialIdea }: Props) {
  const [state, submit, pending] = useActionState(getSuggestions, {
    format: initialFormat,
    idea: initialIdea,
    error: null,
  });
  // Controlled, so nothing typed is lost when a request fails.
  const [format, setFormat] = useState(initialFormat);
  const [idea, setIdea] = useState(initialIdea);

  // Submitted by hand because React resets a form after its action runs, which would
  // switch the chosen format back even when the request failed.
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => submit(form));
  };

  return (
    <form onSubmit={handleSubmit} className="stack" style={{ gap: "var(--space-8)" }}>
      <fieldset className="stack">
        <legend className="visually-hidden">Where is it going?</legend>
        <div className="format-choices">
          {FORMATS.map((option) => (
            <label key={option} className="format-choice">
              <input
                type="radio"
                name="format"
                value={option}
                checked={format === option}
                onChange={() => setFormat(option)}
                className="visually-hidden"
              />
              <span className={`format-shape format-shape-${option}`} aria-hidden="true" />
              <span className="format-name">{FORMAT_LABEL[option]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="idea">Your idea or script</label>
        <textarea
          id="idea"
          name="idea"
          rows={8}
          className="input"
          value={idea}
          onChange={(event) => setIdea(event.target.value)}
          aria-describedby="idea-hint"
          required
        />
        <p id="idea-hint" className="hint">
          Say what happens, who it&apos;s for, and any real numbers or results. The more specific you
          are, the less generic the suggestions.
        </p>
      </div>

      <div className="stack">
        {state.error && !pending && (
          <p className="error" role="alert">
            {state.error}
          </p>
        )}
        <div className="button-row">
          <button type="submit" className="button" disabled={pending}>
            {pending ? "Writing suggestions" : "Get openings and titles"}
          </button>
          <p className="soft" role="status">
            {pending ? "This can take a minute. Keep this page open." : ""}
          </p>
        </div>
      </div>
    </form>
  );
}
