"use client";

import { useOptimistic, useTransition } from "react";
import { chooseHookStyle } from "@/app/actions";
import { HOOK_STYLE_LABEL, HOOK_STYLES, type HookStyle } from "@/lib/video";

type Props = { id: number; title: string; chosen: HookStyle | null };

export function HookStylePicker({ id, title, chosen }: Props) {
  const [shown, show] = useOptimistic<string>(chosen ?? "");
  const [, startTransition] = useTransition();
  return (
    <select
      className="input small"
      aria-label={`Opening style for ${title}`}
      value={shown}
      onChange={(event) => {
        const { value } = event.target;
        startTransition(async () => {
          show(value);
          await chooseHookStyle(id, value);
        });
      }}
    >
      <option value="">How does it open?</option>
      {HOOK_STYLES.map((style) => (
        <option key={style} value={style}>
          {HOOK_STYLE_LABEL[style]}
        </option>
      ))}
    </select>
  );
}
