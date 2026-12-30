import type { ProjectSummary } from "@b0wer/contracts";
import { Plus } from "lucide-react";
import { type ComponentType, useState } from "react";
import { useShell } from "../app/shell.ts";
import { Button } from "../ui/button.tsx";
import { Choices } from "../ui/choices.tsx";
import { joinClasses } from "../ui/classes.ts";
import { addFiles, pickFiles } from "./add-files.ts";
import { MediaPreview } from "./media-preview.tsx";
import { MediaStore } from "./media-store.tsx";
import { ProjectMedia } from "./project-media.tsx";
import { useFileDrop } from "./use-file-drop.ts";

type MediaView = "project" | "store";

const views: ReadonlyArray<{ value: MediaView; name: string }> = [
  { value: "project", name: "This project" },
  { value: "store", name: "All files" },
];

const viewContents: Readonly<
  Record<
    MediaView,
    ComponentType<{ project: ProjectSummary; onPreview: (mediaId: string) => void }>
  >
> = { project: ProjectMedia, store: MediaStore };

export function MediaSidebar({ project }: { project: ProjectSummary }) {
  const { id: projectId } = project;
  const [view, setView] = useState<MediaView>("project");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewed = useShell(({ media }) => media.find(({ id }) => id === previewId) ?? null);
  const { isOver, handlers } = useFileDrop((files) => addFiles(projectId, files));
  const Contents = viewContents[view];

  return (
    <aside
      aria-label="Media"
      {...handlers}
      className={joinClasses(
        "flex w-70 shrink-0 flex-col gap-3 overflow-auto border-l border-line p-3",
        isOver && "outline-2 -outline-offset-4 outline-accent outline-dashed"
      )}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium">Media</h2>
        <Button size="small" onClick={() => pickFiles(projectId)}>
          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          Add files
        </Button>
      </div>
      <Choices label="Files to show" options={views} value={view} onChange={setView} />
      <Contents project={project} onPreview={setPreviewId} />
      <MediaPreview item={previewed} onClose={() => setPreviewId(null)} />
    </aside>
  );
}
