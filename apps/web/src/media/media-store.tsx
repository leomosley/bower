import type { ProjectSummary } from "@b0wer/contracts";
import { useState } from "react";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { Button } from "../ui/button.tsx";
import { joinClasses } from "../ui/classes.ts";
import { Modal, ModalHeader } from "../ui/modal.tsx";
import { MediaPicture, RemoveButton, tileClasses } from "./media-tile.tsx";

function StoreContents({ project, onClose }: { project: ProjectSummary; onClose: () => void }) {
  const store = useShell(({ media }) => media);
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const inProject = new Set(project.media.map(({ id }) => id));
  const toggle = (id: string) =>
    setPicked((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  const add = async () => {
    await call((client) => client.AddMediaToProject({ projectId: project.id, mediaIds: picked }));
    onClose();
  };
  return (
    <>
      <div className="grid min-h-48 grid-cols-[repeat(auto-fill,minmax(110px,1fr))] content-start gap-2 overflow-auto px-5 py-4">
        {store.map((item) => {
          const isUsed = inProject.has(item.id);
          return (
            <div key={item.id} className="group relative">
              <button
                type="button"
                disabled={isUsed}
                aria-pressed={picked.includes(item.id)}
                onClick={() => toggle(item.id)}
                className={joinClasses(
                  tileClasses,
                  "aria-pressed:border-accent aria-pressed:ring-1 aria-pressed:ring-accent"
                )}
              >
                <MediaPicture item={item} />
                <span className="truncate">{item.name}</span>
                {isUsed ? <span className="text-quiet">In this project</span> : null}
              </button>
              {isUsed ? null : (
                <RemoveButton
                  label={`Remove ${item.name} from the media store`}
                  onClick={() => call((client) => client.ForgetMedia({ mediaId: item.id }))}
                />
              )}
            </div>
          );
        })}
        {store.length === 0 ? <p className="text-quiet">Nothing here yet</p> : null}
      </div>
      <footer className="flex justify-end border-t border-line px-5 py-4">
        <Button variant="primary" disabled={picked.length === 0} onClick={add}>
          Add to project
        </Button>
      </footer>
    </>
  );
}

export function MediaStore({
  project,
  open,
  onClose,
}: {
  project: ProjectSummary;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      className="h-fit max-h-[calc(100%-2rem)] w-[min(44rem,calc(100%-2rem))] flex-col"
    >
      <ModalHeader title="Media store" />
      <StoreContents project={project} onClose={onClose} />
    </Modal>
  );
}
