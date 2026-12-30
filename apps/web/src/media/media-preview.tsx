import type { MediaItem } from "@b0wer/contracts";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { X } from "lucide-react";
import type { CSSProperties } from "react";
import { call } from "../app/rpc.ts";
import { Button, buttonClasses } from "../ui/button.tsx";
import { dialogBackdropClasses } from "../ui/classes.ts";

const widescreen = 16 / 9;

const pictureClasses = "h-auto w-preview rounded-lg bg-stage object-contain";

const pictureStyle = ({
  width,
  height,
}: MediaItem): CSSProperties & { "--preview-ratio": number } => {
  const ratio = width && height ? width / height : widescreen;
  return { "--preview-ratio": ratio, aspectRatio: ratio };
};

function Playback({ item }: { item: MediaItem }) {
  const { id, kind, name } = item;
  const source = `/api/media/${id}/file`;
  if (kind === "image") {
    return <img src={source} alt={name} style={pictureStyle(item)} className={pictureClasses} />;
  }
  if (kind === "audio") {
    return <audio src={source} controls autoPlay className="w-dialog" />;
  }
  return (
    <video src={source} controls autoPlay style={pictureStyle(item)} className={pictureClasses} />
  );
}

function MissingFile({ item: { id, path } }: { item: MediaItem }) {
  return (
    <div className="grid w-dialog justify-items-center gap-3 text-center">
      <p className="text-failed">File missing</p>
      <p className="text-xs wrap-anywhere text-quiet">It was at {path}</p>
      <Button onClick={() => call((client) => client.LocateMedia({ mediaId: id }))}>
        Find the file
      </Button>
    </div>
  );
}

export function MediaPreview({ item, onClose }: { item: MediaItem | null; onClose: () => void }) {
  return (
    <Dialog open={item !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogBackdrop className={dialogBackdropClasses} />
      <DialogContent
        onClick={({ target, currentTarget }) => (target === currentTarget ? onClose() : undefined)}
        className="fixed inset-0 m-0 grid size-full max-h-none max-w-none place-content-center justify-items-center gap-3 border-0 bg-transparent p-0 text-ink scheme-dark outline-none backdrop:bg-transparent"
      >
        {item?.missing ? <MissingFile item={item} /> : null}
        {item && !item.missing ? <Playback key={item.path} item={item} /> : null}
        <DialogTitle className="w-dialog truncate text-center font-medium">
          {item?.name ?? ""}
        </DialogTitle>
        <DialogClose
          aria-label="Close"
          className={buttonClasses("plain", "icon", "absolute top-3 right-3")}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
