import type { VideoExport } from "@b0wer/contracts";
import { X } from "lucide-react";
import { Age, WorkSpinner } from "../sidebar/project-status.tsx";
import { IconButton } from "../ui/icon-button.tsx";
import { percentLabel, settingsLabel, sizeLabel } from "./labels.ts";

const rowClasses =
  "flex w-full items-center gap-2.5 rounded-md p-1.5 text-left transition-colors hover:bg-hover aria-current:bg-selected";

function RunningRow({
  version,
  progress,
  isSelected,
  onSelect,
}: {
  version: number;
  progress: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button type="button" aria-current={isSelected} onClick={onSelect} className={rowClasses}>
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-field">
        <WorkSpinner />
      </span>
      <span className="grid gap-0.5">
        <span className="font-medium">Version {version}</span>
        <span className="text-xs text-quiet tabular-nums">Exporting {percentLabel(progress)}</span>
      </span>
    </button>
  );
}

function VersionRow({
  version,
  isSelected,
  onSelect,
}: {
  version: VideoExport;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { id, missing, createdAt, size, name } = version;
  return (
    <button
      type="button"
      aria-current={isSelected}
      title={name}
      onClick={onSelect}
      className={rowClasses}
    >
      {missing ? (
        <span className="size-11 shrink-0 rounded-md bg-field" />
      ) : (
        <img
          src={`/api/exports/${id}/thumbnail`}
          alt=""
          className="size-11 shrink-0 rounded-md bg-stage object-cover"
        />
      )}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex items-center gap-2">
          <span className="flex-1 truncate font-medium">Version {version.version}</span>
          <Age since={createdAt} />
        </span>
        {missing ? (
          <span className="text-xs text-failed">File missing</span>
        ) : (
          <span className="truncate text-xs text-quiet tabular-nums">
            {settingsLabel(version)} · {sizeLabel(size)}
          </span>
        )}
      </span>
    </button>
  );
}

export function VersionList({
  versions,
  progress,
  selectedId,
  onSelect,
  onHide,
}: {
  versions: ReadonlyArray<VideoExport>;
  progress: number | null;
  selectedId: string | null;
  onSelect: (exportId: string | null) => void;
  onHide: () => void;
}) {
  return (
    <aside
      aria-label="Versions"
      className="flex max-h-48 min-h-0 shrink-0 flex-col border-t border-line @editor:max-h-none @editor:w-media @editor:border-t-0 @editor:border-l"
    >
      <header className="flex items-center justify-between py-1.5 pr-1.5 pl-row">
        <h2 className="text-xs text-quiet">Versions</h2>
        <IconButton icon={X} label="Hide versions" variant="subtle" size="tiny" onClick={onHide} />
      </header>
      <div className="grid content-start gap-0.5 overflow-auto p-sidebar pt-0">
        {progress === null ? null : (
          <RunningRow
            version={(versions[0]?.version ?? 0) + 1}
            progress={progress}
            isSelected={selectedId === null}
            onSelect={() => onSelect(null)}
          />
        )}
        {versions.map((version) => (
          <VersionRow
            key={version.id}
            version={version}
            isSelected={version.id === selectedId}
            onSelect={() => onSelect(version.id)}
          />
        ))}
      </div>
    </aside>
  );
}
