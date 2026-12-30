import type { ProjectSummary } from "@b0wer/contracts";
import { Library, Plus } from "lucide-react";
import { useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { call } from "../app/rpc.ts";
import { type LinkedItem, useProjectMedia } from "../app/shell.ts";
import { Button } from "../ui/button.tsx";
import { joinClasses } from "../ui/classes.ts";
import { ConfirmDialog } from "../ui/confirm-dialog.tsx";
import { addFiles, mediaDragType, pickFiles } from "./add-files.ts";
import { MediaPreview } from "./media-preview.tsx";
import { MediaStore } from "./media-store.tsx";
import { MediaPicture, RemoveButton, tileClasses } from "./media-tile.tsx";
import { useFileDrop } from "./use-file-drop.ts";

export function MediaSidebar({ project }: { project: ProjectSummary }) {
  const { id: projectId } = project;
  const media = useProjectMedia(project);
  const clips = useProjectState(({ editor }) => editor?.composition.clips);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<LinkedItem | null>(null);
  const [isStoreOpen, setStoreOpen] = useState(false);
  const { isOver, handlers } = useFileDrop((files) => addFiles(projectId, files));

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
    <aside
      aria-label="Media"
      {...handlers}
      className={joinClasses(
        "flex w-70 shrink-0 flex-col gap-3 overflow-auto border-l border-line p-3",
        isOver && "outline-2 -outline-offset-4 outline-accent outline-dashed"
      )}
    >
      <h2 className="text-base font-medium">Media</h2>
      <div className="grid grid-cols-2 gap-2">
        <Button size="small" onClick={() => pickFiles(projectId)}>
          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          Add files
        </Button>
        <Button size="small" onClick={() => setStoreOpen(true)}>
          <Library size={16} strokeWidth={1.75} aria-hidden="true" />
          Media store
        </Button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2">
        {media.map((item) => (
          <div key={item.id} className="group relative">
            <button
              type="button"
              draggable
              onDragStart={({ dataTransfer }) => dataTransfer.setData(mediaDragType, item.id)}
              onClick={() => setPreviewId(item.id)}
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
      <MediaStore project={project} open={isStoreOpen} onClose={() => setStoreOpen(false)} />
      <MediaPreview
        item={media.find(({ id }) => id === previewId) ?? null}
        onClose={() => setPreviewId(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        title="Remove this file?"
        description={`The edit uses ${removing?.name ?? "it"}. It will show as missing in the timeline until you add it again.`}
        action="Remove"
        onConfirm={() => (removing ? remove(removing) : undefined)}
        onClose={() => setRemoving(null)}
      />
    </aside>
  );
}
