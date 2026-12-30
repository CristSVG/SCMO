import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { removeVideo, saveVideo } from "@/app/actions";
import { DeleteVideoButton } from "@/components/delete-video-button";
import { VideoForm } from "@/components/video-form";
import { getVideo } from "@/lib/db";
import { toFormValues } from "@/lib/video-form";

export const metadata: Metadata = { title: "Edit video" };

type Props = { params: Promise<{ id: string }> };

export default async function EditVideoPage({ params }: Props) {
  const video = getVideo(Number((await params).id));
  if (!video) notFound();

  return (
    <div className="sections">
      <div className="page-intro">
        <h1>{video.title}</h1>
        {video.draftId !== null && (
          <p>
            <Link href={`/ideas/${video.draftId}`}>See the suggestions it came from</Link>
          </p>
        )}
      </div>
      <VideoForm
        initial={toFormValues(video)}
        save={saveVideo.bind(null, video.id)}
        submitLabel="Save video"
      >
        <DeleteVideoButton remove={removeVideo.bind(null, video.id)} />
      </VideoForm>
    </div>
  );
}
