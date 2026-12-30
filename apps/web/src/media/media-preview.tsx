import type { MediaItem } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import { Button } from "../ui/button.tsx";
import { Modal, ModalHeader } from "../ui/modal.tsx";

function Playback({ item: { id, kind, name } }: { item: MediaItem }) {
  const source = `/api/media/${id}/file`;
  if (kind === "image") {
    return <img src={source} alt={name} className="max-h-[70vh] max-w-full object-contain" />;
  }
  if (kind === "audio") {
    return <audio src={source} controls autoPlay className="w-full" />;
  }
  return <video src={source} controls autoPlay className="max-h-[70vh] max-w-full" />;
}

export function MediaPreview({ item, onClose }: { item: MediaItem | null; onClose: () => void }) {
  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      className="h-fit max-h-[calc(100%-2rem)] w-[min(44rem,calc(100%-2rem))] flex-col"
    >
      <ModalHeader title={item?.name ?? ""} />
      <div className="grid min-h-64 place-items-center p-4">
        {item?.missing ? (
          <div className="grid justify-items-center gap-3 text-center">
            <p className="text-failed">File missing</p>
            <p className="text-xs wrap-anywhere text-quiet">It was at {item.path}</p>
            <Button onClick={() => call((client) => client.LocateMedia({ mediaId: item.id }))}>
              Find the file
            </Button>
          </div>
        ) : null}
        {item && !item.missing ? <Playback key={item.path} item={item} /> : null}
      </div>
    </Modal>
  );
}
