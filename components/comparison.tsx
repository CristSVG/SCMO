import Link from "next/link";
import type { CSSProperties } from "react";
import { formatMultiple, type Group, type Strength } from "@/lib/insights";
import { FORMAT_LABEL } from "@/lib/video";

/** The strip runs from a tenth to ten times the usual, with the usual in the middle. */
const AXIS = [
  { multiple: 0.2, label: "0.2x" },
  { multiple: 1, label: "Your usual" },
  { multiple: 5, label: "5x" },
];

function position(multiple: number): number {
  const spread = (Math.log10(Math.max(multiple, 0.1)) + 1) / 2;
  return Math.min(1, spread) * 100;
}

const STRENGTH_LABEL: Record<Strength, string> = {
  too_few: "too few to tell",
  early_sign: "an early sign",
  pattern: "a stronger sign",
};

function tipSide(left: number): string {
  if (left < 25) return "strip-tip strip-tip-left";
  if (left > 75) return "strip-tip strip-tip-right";
  return "strip-tip";
}

type Props = { groups: Group<string>[]; nameOf: (key: string) => string };

export function Comparison({ groups, nameOf }: Props) {
  return (
    <div className="comparison">
      <ul>
        {groups.map((group) => {
          const count = group.videos.length;
          return (
            <li
              key={group.key}
              className={`comparison-row${group.strength === "too_few" ? " too-few" : ""}`}
            >
              <h3>{nameOf(group.key)}</h3>
              <div className="strip">
                <span className="strip-usual" aria-hidden="true" />
                {group.videos.map((video) => {
                  const left = position(video.multiple);
                  return (
                    <Link
                      key={video.id}
                      href={`/videos/${video.id}`}
                      className="strip-dot"
                      style={{ left: `${left}%`, "--dot": `var(--${video.format})` } as CSSProperties}
                      aria-label={`${video.title}, ${FORMAT_LABEL[video.format]}, ${formatMultiple(video.multiple)} your usual views`}
                    >
                      <span className={tipSide(left)} aria-hidden="true">
                        <strong>{formatMultiple(video.multiple)} your usual</strong>
                        <br />
                        {video.title}
                      </span>
                    </Link>
                  );
                })}
              </div>
              <p className="small">
                <strong>{formatMultiple(group.medianMultiple)} your usual</strong>
                {group.medianPercentViewed !== null &&
                  `, ${Math.round(group.medianPercentViewed)}% watched`}
                <br />
                <span className="soft">
                  {count} {count === 1 ? "video" : "videos"}, {STRENGTH_LABEL[group.strength]}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
      <div className="comparison-row" aria-hidden="true">
        <span />
        <div className="strip-axis">
          {AXIS.map(({ multiple, label }) => (
            <span
              key={label}
              className={multiple === 1 ? "axis-usual" : undefined}
              style={{ left: `${position(multiple)}%` }}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
