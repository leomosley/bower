import type { ProjectSummary } from "@b0wer/contracts";
import { useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { call } from "../app/rpc.ts";
import type { LinkedItem } from "../app/shell.ts";
import { ConfirmDialog } from "../ui/confirm-dialog.tsx";
import { MediaGallery } from "./media-gallery.tsx";

export function ProjectMedia({
  project: { id: projectId },
  items,
  onPreview,
}: {
  project: ProjectSummary;
  items: ReadonlyArray<LinkedItem>;
  onPreview: (mediaId: string) => void;
}) {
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
      <MediaGallery
        items={items}
        isDraggable
        actionsFor={(item) => ({
          remove: {
            label: `Remove ${item.name} from this project`,
            run: () => askToRemove(item),
          },
          add: null,
        })}
        onPreview={onPreview}
      />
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
