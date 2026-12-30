import type { MediaItem } from "@b0wer/contracts";
import { Image, type LucideIcon, Music, Video, X } from "lucide-react";
import { useState } from "react";
import { joinClasses } from "../ui/classes.ts";

const icons: Readonly<Record<MediaItem["kind"], LucideIcon>> = {
  audio: Music,
  video: Video,
  image: Image,
};

export function MediaPicture({
  item: { id, kind, missing, path },
  className = "h-18",
}: {
  item: MediaItem;
  className?: string;
}) {
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const Icon = icons[kind];
  const frame = joinClasses(
    "grid w-full place-items-center overflow-hidden rounded-md bg-floating",
    className
  );
  if (missing) {
    return (
      <span className={joinClasses(frame, "border border-dashed border-failed text-failed")}>
        File missing
      </span>
    );
  }
  if (kind === "audio" || failedPath === path) {
    return (
      <span className={joinClasses(frame, "text-quiet")}>
        <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className={frame}>
      <img
        src={`/api/media/${id}/thumbnail`}
        alt=""
        draggable={false}
        onError={() => setFailedPath(path)}
        className="size-full object-cover"
      />
    </span>
  );
}

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full border border-edge bg-floating opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
    >
      <X size={12} aria-hidden="true" />
    </button>
  );
}

export const tileGridClasses = "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2";

export const tileClasses =
  "grid w-full min-w-0 gap-1 rounded-lg border border-line bg-raised p-1 text-center text-xs leading-4 transition-colors enabled:hover:bg-hover";
