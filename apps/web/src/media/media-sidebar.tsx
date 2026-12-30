import type { MediaItem, ProjectSummary } from "@b0wer/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useProjectMedia, useShell } from "../app/shell.ts";
import { IconButton } from "../ui/icon-button.tsx";
import { SearchField } from "../ui/search-field.tsx";
import { TabStrip } from "../ui/tab-strip.tsx";
import { addFiles, pickFiles } from "./add-files.ts";
import { EmptyMedia } from "./empty-media.tsx";
import { MediaPreview } from "./media-preview.tsx";
import { MediaStore } from "./media-store.tsx";
import { ProjectMedia } from "./project-media.tsx";
import { useFileDrop } from "./use-file-drop.ts";

type MediaView = "project" | "store";

const viewNames: Readonly<Record<MediaView, string>> = {
  project: "This project",
  store: "All files",
};

const views: ReadonlyArray<MediaView> = ["project", "store"];

const matching = <Item extends MediaItem>(
  items: ReadonlyArray<Item>,
  search: string
): ReadonlyArray<Item> => {
  const wanted = search.trim().toLowerCase();
  return items.filter(({ name }) => name.toLowerCase().includes(wanted));
};

function DropHint() {
  return (
    <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-lg border-2 border-dashed border-accent bg-body/85 font-medium">
      Drop to add to this project
    </div>
  );
}

export function MediaSidebar({ project }: { project: ProjectSummary }) {
  const { id: projectId } = project;
  const [view, setView] = useState<MediaView>("project");
  const [search, setSearch] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const store = useShell(({ media }) => media);
  const linked = useProjectMedia(project);
  const { isOver, handlers } = useFileDrop((files) => addFiles(projectId, files));
  const counts = { project: linked.length, store: store.length };
  const found = { project: matching(linked, search), store: matching(store, search) };
  const pick = () => pickFiles(projectId);

  return (
    <aside
      aria-label="Media"
      {...handlers}
      className="relative flex min-h-0 w-media shrink-0 flex-col bg-body"
    >
      <TabStrip
        label="Files to show"
        tabs={views.map((value) => ({ value, name: viewNames[value], count: counts[value] }))}
        active={view}
        onSelect={setView}
      />
      <div className="flex min-h-0 flex-1 flex-col border-l border-line">
        <header className="flex items-center gap-1 p-sidebar">
          <SearchField label="Search media" value={search} onChange={setSearch} />
          <IconButton icon={Plus} label="Add files" onClick={pick} />
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto px-row pt-2 pb-4">
          {counts[view] === 0 ? <EmptyMedia onPick={pick} /> : null}
          {counts[view] > 0 && found[view].length === 0 ? (
            <p className="py-8 text-center text-quiet">No files match your search</p>
          ) : null}
          {view === "project" ? (
            <ProjectMedia project={project} items={found.project} onPreview={setPreviewId} />
          ) : (
            <MediaStore project={project} items={found.store} onPreview={setPreviewId} />
          )}
        </div>
      </div>
      {isOver ? <DropHint /> : null}
      <MediaPreview
        item={store.find(({ id }) => id === previewId) ?? null}
        onClose={() => setPreviewId(null)}
      />
    </aside>
  );
}
