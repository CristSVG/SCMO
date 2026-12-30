import { FORMAT_LABEL, type Format } from "@/lib/video";

export function FormatTag({ format }: { format: Format }) {
  return (
    <span className="format-tag">
      <span className={`dot fill-${format}`} aria-hidden="true" />
      {FORMAT_LABEL[format]}
    </span>
  );
}
