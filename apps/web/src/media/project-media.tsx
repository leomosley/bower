import type { ProjectSummary } from "@b0wer/contracts";
import { useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { call } from "../app/rpc.ts";
import { type LinkedItem, useProjectMedia } from "../app/shell.ts";
import { ConfirmDialog } from "../ui/confirm-dialog.tsx";
import { mediaDragType } from "./add-files.ts";
import { MediaPicture, RemoveButton, tileClasses, tileGridClasses } from "./media-tile.tsx";

export function ProjectMedia({
  project,
  onPreview,
}: {
  project: ProjectSummary;
  onPreview: (mediaId: string) => void;
}) {
  const { id: projectId } = project;
  const media = useProjectMedia(project);
  const clips = useProjectState(({ editor }) => editor?.composition.clips);
  const [removing, setRemoving] = useState<LinkedItem | null>(null);

  const remove = ({ id: mediaId }: LinkedItem) =>
    call((client) => client.RemoveMediaFromProject({ projectId, mediaId }));
  const askToRemove = (item: LinkedItem) => {
    const isUsed = clips?.some(({ src }) => src === item.src);
    if (isUsed) {
      setRemoving(item);
      return;
    }
    void remove(item);
  };

  return (
    <>
      <div className={tileGridClasses}>
        {media.map((item) => (
          <div key={item.id} className="group relative">
            <button
              type="button"
              draggable
              onDragStart={({ dataTransfer }) => dataTransfer.setData(mediaDragType, item.id)}
              onClick={() => onPreview(item.id)}
              className={tileClasses}
            >
              <MediaPicture item={item} />
              <span className="truncate">{item.name}</span>
            </button>
            <RemoveButton
              label={`Remove ${item.name} from this project`}
              onClick={() => askToRemove(item)}
            />
          </div>
        ))}
      </div>
      <div className="grid min-h-24 flex-1 place-items-center rounded-lg border border-dashed border-edge p-4 text-center text-quiet">
        Drop media and music files here
      </div>
      <ConfirmDialog
        open={removing !== null}
        title="Remove this file?"
        description={`The edit uses ${removing?.name ?? "it"}. It will show as missing in the timeline until you add it again.`}
        action="Remove"
        onConfirm={() => (removing ? remove(removing) : undefined)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
