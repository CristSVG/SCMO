import Link from "next/link";
import { FairTestPanel } from "@/components/fair-test";
import { FormatTag } from "@/components/format-tag";
import { IdeaForm } from "@/components/idea-form";
import { getDraft, listRecentDrafts, listVideos } from "@/lib/db";
import { fairTest } from "@/lib/insights";
import { FORMATS } from "@/lib/video";

type Props = { searchParams: Promise<{ format?: string; from?: string }> };

export default async function NewIdeaPage({ searchParams }: Props) {
  const { format, from } = await searchParams;
  const reused = from ? getDraft(Number(from)) : null;
  const drafts = listRecentDrafts(5);

  return (
    <div className="with-aside">
      <div className="sections">
        <div className="stack" style={{ gap: "var(--space-8)" }}>
          <h1>What&apos;s the next video?</h1>
          <IdeaForm
            key={`${format}-${from}`}
            initialFormat={FORMATS.find((known) => known === format) ?? "short"}
            initialIdea={reused?.idea ?? ""}
          />
        </div>
        {drafts.length > 0 && (
          <section className="stack">
            <h2>Recent ideas</h2>
            <ul className="rows">
              {drafts.map((draft) => (
                <li key={draft.id} className="row">
                  <Link href={`/ideas/${draft.id}`} className="row-link">
                    {draft.idea.length > 90 ? `${draft.idea.slice(0, 90).trimEnd()}...` : draft.idea}
                  </Link>
                  <span className="small" style={{ gridColumn: "span 2" }}>
                    <FormatTag format={draft.format} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <aside>
        <FairTestPanel test={fairTest(listVideos())} />
      </aside>
    </div>
  );
}
