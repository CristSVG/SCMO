"use client";

/** Sits inside the video form, so it submits its own action in place of the form's. */
export function DeleteVideoButton({ remove }: { remove: () => Promise<void> }) {
  return (
    <button
      type="submit"
      className="button button-quiet"
      formAction={remove}
      onClick={(event) => {
        if (!window.confirm("Delete this video and its results?")) event.preventDefault();
      }}
    >
      Delete video
    </button>
  );
}
