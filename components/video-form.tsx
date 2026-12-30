"use client";

import { useActionState, type ReactNode } from "react";
import type { VideoFormState } from "@/app/actions";
import {
  FORMAT_LABEL,
  FORMATS,
  HOOK_STYLE_LABEL,
  HOOK_STYLES,
  SOURCE_LABEL,
  SOURCES,
} from "@/lib/video";
import type { VideoFormValues } from "@/lib/video-form";

type Name = keyof VideoFormValues;
type Props = {
  initial: VideoFormValues;
  save: (state: VideoFormState, form: FormData) => Promise<VideoFormState>;
  submitLabel: string;
  children?: ReactNode;
};

export function VideoForm({ initial, save, submitLabel, children }: Props) {
  const [state, submit, pending] = useActionState(save, { values: initial, errors: {} });

  const control = (name: Name, hasHint = false) => ({
    id: name,
    name,
    className: "input",
    defaultValue: state.values[name],
    "aria-invalid": state.errors[name] ? true : undefined,
    "aria-describedby":
      [hasHint && `${name}-hint`, state.errors[name] && `${name}-error`].filter(Boolean).join(" ") ||
      undefined,
  });

  const field = (name: Name, label: string, input: ReactNode, hint?: string, wide = false) => (
    <div className={`field${wide ? " field-wide" : ""}`}>
      <label htmlFor={name}>{label}</label>
      {input}
      {hint && (
        <p id={`${name}-hint`} className="hint">
          {hint}
        </p>
      )}
      {state.errors[name] && (
        <p id={`${name}-error`} className="error small">
          {state.errors[name]}
        </p>
      )}
    </div>
  );

  // A select keeps its first render's default, so it's remounted when the action returns values.
  const select = (name: Name, labels: Record<string, string>, options: readonly string[], prompt?: string) => (
    <select key={state.values[name]} {...control(name)}>
      {prompt && <option value="">{prompt}</option>}
      {options.map((option) => (
        <option key={option} value={option}>
          {labels[option]}
        </option>
      ))}
    </select>
  );

  return (
    <form action={submit} className="sections" noValidate>
      <section className="stack" aria-labelledby="about-heading">
        <h2 id="about-heading">The video</h2>
        <div className="field-grid">
          {field("title", "Title or cover text", <input type="text" {...control("title")} />, undefined, true)}
          {field("format", "Where it goes", select("format", FORMAT_LABEL, FORMATS, "Choose one"))}
          {field(
            "source",
            "Opening and title came from",
            select("source", SOURCE_LABEL, SOURCES),
          )}
          {field(
            "hook",
            "Opening words",
            <textarea rows={3} {...control("hook", true)} />,
            "What you say or show in the first few seconds.",
            true,
          )}
          {field("hookStyle", "Opening style", select("hookStyle", HOOK_STYLE_LABEL, HOOK_STYLES, "Not chosen yet"))}
          {field(
            "topic",
            "Topic",
            <input type="text" {...control("topic", true)} />,
            "Use the same word each time so videos group together.",
          )}
          {field(
            "length",
            "Length",
            <input type="text" inputMode="text" placeholder="0:45" {...control("length")} />,
          )}
          {field(
            "youtubeLink",
            "YouTube link",
            <input type="url" {...control("youtubeLink", true)} />,
            "Lets the app fill in the stats when YouTube is connected.",
          )}
        </div>
      </section>

      <section className="stack" aria-labelledby="results-heading">
        <div className="stack-tight">
          <h2 id="results-heading">How it did</h2>
          <p className="soft">Leave these empty until the video has been up for seven days.</p>
        </div>
        <div className="field-grid">
          {field("postedOn", "Posted on", <input type="date" {...control("postedOn")} />)}
          {field(
            "viewsAt7Days",
            "Views after 7 days",
            <input type="text" inputMode="numeric" {...control("viewsAt7Days", true)} />,
            "For older videos, set the dates in your stats to the first 7 days. Total views would make old videos look stronger than new ones.",
          )}
          {field(
            "averagePercentViewed",
            "Average percentage viewed",
            <input type="text" inputMode="decimal" {...control("averagePercentViewed", true)} />,
            "If you only have average watch time, divide it by the video's length.",
          )}
        </div>
      </section>

      <div className="stack">
        {Object.keys(state.errors).length > 0 && (
          <p className="error" role="alert">
            Not saved yet. Check the fields marked above.
          </p>
        )}
        <div className="button-row">
          <button type="submit" className="button" disabled={pending}>
            {pending ? "Saving" : submitLabel}
          </button>
          {children}
        </div>
      </div>
    </form>
  );
}
