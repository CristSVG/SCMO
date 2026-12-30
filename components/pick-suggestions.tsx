"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { Hook, Title } from "@/lib/suggestions";
import { type Format, HOOK_STYLE_LABEL } from "@/lib/video";

type Props = {
  format: Format;
  hooks: Hook[];
  titles: Title[];
  save: (form: FormData) => Promise<void>;
};

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="button" disabled={pending}>
      {pending ? "Saving" : "Save to my videos"}
    </button>
  );
}

export function PickSuggestions({ format, hooks, titles, save }: Props) {
  const [hook, setHook] = useState(0);
  const [title, setTitle] = useState(0);
  const isLong = format === "long";

  const openings = (
    <fieldset key="openings" className="stack">
      <legend className="stack-tight option-heading">
        <h2>Pick an opening</h2>
        <p className="soft">
          {isLong
            ? "The first 30 seconds, which decide whether people stay."
            : "The first couple of seconds, before someone swipes."}
        </p>
      </legend>
      <div className={`options ${isLong ? "options-wide" : "options-tall"}`}>
        {hooks.map((option, index) => (
          <label key={index} className="option">
            <span className="option-name">
              <input
                type="radio"
                name="hook"
                value={index}
                checked={hook === index}
                onChange={() => setHook(index)}
              />
              {HOOK_STYLE_LABEL[option.style]}
            </span>
            {!isLong && (
              <span className={`frame frame-${format} fill-${format}`}>
                <span className="frame-words">{option.onScreen}</span>
                <span className="frame-shot">{option.firstShot}</span>
              </span>
            )}
            <span>&ldquo;{option.spoken}&rdquo;</span>
            {isLong && <span className="small">On camera: {option.firstShot}</span>}
            <span className="small soft">{option.why}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  const titleHeading = {
    long: { name: "Pick a title and thumbnail", note: "What earns the click." },
    short: { name: "Pick a title", note: "Shown under your Short." },
    reel: { name: "Pick the cover text", note: "Shown on your profile grid." },
  }[format];

  const titleOptions = (
    <fieldset key="titles" className="stack">
      <legend className="stack-tight option-heading">
        <h2>{titleHeading.name}</h2>
        <p className="soft">{titleHeading.note}</p>
      </legend>
      <div className="options options-wide">
        {titles.map((option, index) => (
          <label key={index} className="option">
            {isLong && (
              <span className={`frame frame-${format} fill-${format}`}>
                <span className="frame-words">{option.thumbnailText}</span>
                <span className="frame-shot">{option.thumbnailImage}</span>
              </span>
            )}
            <span className="option-name" style={{ alignItems: "start" }}>
              <input
                type="radio"
                name="title"
                value={index}
                checked={title === index}
                onChange={() => setTitle(index)}
              />
              <span>{option.text}</span>
            </span>
            <span className="small soft">{option.why}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form action={save} className="sections">
      {isLong ? [titleOptions, openings] : [openings, titleOptions]}
      <div className="save-bar">
        <p>
          <strong>{titles[title]?.text}</strong>
          <br />
          {hooks[hook] && HOOK_STYLE_LABEL[hooks[hook].style]}
        </p>
        <SaveButton />
      </div>
    </form>
  );
}
