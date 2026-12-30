import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { planVideo } from "@/app/actions";
import { FormatTag } from "@/components/format-tag";
import { PickSuggestions } from "@/components/pick-suggestions";
import { getDraft } from "@/lib/db";
import { FORMAT_LABEL, FORMATS } from "@/lib/video";

export const metadata: Metadata = { title: "Suggestions" };

type Props = { params: Promise<{ id: string }> };

export default async function SuggestionsPage({ params }: Props) {
  const draft = getDraft(Number((await params).id));
  if (!draft) notFound();
  const { appeal, weakSpots, hooks, titles, beats, caption } = draft.suggestions;

  return (
    <div className="sections">
      <div className="page-intro">
        <h1>Suggestions for your idea</h1>
        <FormatTag format={draft.format} />
        <p style={{ fontSize: "var(--text-lead)" }}>{appeal}</p>
        <details>
          <summary>Show the idea you entered</summary>
          <p className="preserve-lines" style={{ marginTop: "var(--space-3)" }}>
            {draft.idea}
          </p>
        </details>
      </div>

      <section className="stack">
        <h2>Where you&apos;d lose people</h2>
        <ul className="pairs">
          {weakSpots.map((spot) => (
            <li key={spot.problem} className="panel stack-tight">
              <h3>{spot.problem}</h3>
              <p>{spot.fix}</p>
            </li>
          ))}
        </ul>
      </section>

      <PickSuggestions
        format={draft.format}
        hooks={hooks}
        titles={titles}
        save={planVideo.bind(null, draft.id)}
      />

      <section className="stack">
        <h2>How it could run</h2>
        <ol className="beats panel">
          {beats.map((beat) => (
            <li key={beat.time}>
              <span className="time">{beat.time}</span>
              <p>{beat.what}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="stack">
        <h2>{draft.format === "long" ? "Description" : "Caption"}</h2>
        <p className="panel preserve-lines" style={{ maxWidth: "none" }}>
          {caption}
        </p>
      </section>

      <section className="stack">
        <h2>Use this idea somewhere else</h2>
        <div className="button-row">
          {FORMATS.filter((format) => format !== draft.format).map((format) => (
            <Link key={format} href={`/?format=${format}&from=${draft.id}`} className="button button-quiet">
              Make the {FORMAT_LABEL[format]} version
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
