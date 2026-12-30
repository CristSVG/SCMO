import type { Metadata } from "next";
import { saveVideo } from "@/app/actions";
import { VideoForm } from "@/components/video-form";
import { EMPTY_VIDEO_FORM } from "@/lib/video-form";

export const metadata: Metadata = { title: "Add a video" };

export default function NewVideoPage() {
  return (
    <div className="sections">
      <h1>Add a video</h1>
      <VideoForm initial={EMPTY_VIDEO_FORM} save={saveVideo.bind(null, null)} submitLabel="Save video" />
    </div>
  );
}
