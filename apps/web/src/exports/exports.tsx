import type { ProjectSummary } from "@b0wer/contracts";
import { History } from "lucide-react";
import { useEffect, useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { Button } from "../ui/button.tsx";
import { ExportProgress } from "./export-progress.tsx";
import { VersionList } from "./version-list.tsx";
import { VersionView } from "./version-view.tsx";

export function Exports({ project, isShown }: { project: ProjectSummary; isShown: boolean }) {
  const { id: projectId, exports: versions } = project;
  const exporting = useProjectState((state) => state.exporting);
  const isRunning = exporting._tag === "Running";
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [isListOpen, setIsListOpen] = useState(false);
  const hasChoice = versions.length > 1;
  const chosen = versions.find(({ id }) => id === chosenId);
  const shown = chosen ?? (isRunning ? undefined : versions[0]);
  useEffect(() => {
    if (isRunning) {
      setChosenId(null);
    }
  }, [isRunning]);

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col @editor:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-5">
          {exporting._tag === "Failed" ? (
            <p role="alert" className="max-h-24 overflow-auto text-xs wrap-anywhere text-failed">
              {exporting.message}
            </p>
          ) : null}
          {isRunning && !shown ? (
            <ExportProgress projectId={projectId} progress={exporting.progress} />
          ) : null}
          {shown ? (
            <VersionView
              key={shown.id}
              version={shown}
              otherNames={versions.filter(({ id }) => id !== shown.id).map(({ name }) => name)}
              isShown={isShown}
            >
              {hasChoice ? (
                <Button
                  size="small"
                  aria-expanded={isListOpen}
                  onClick={() => setIsListOpen(!isListOpen)}
                  className="aria-expanded:bg-selected"
                >
                  <History size={14} strokeWidth={1.75} aria-hidden="true" />
                  Versions
                  <span className="font-normal text-quiet tabular-nums">{versions.length}</span>
                </Button>
              ) : null}
            </VersionView>
          ) : null}
        </div>
        {hasChoice && isListOpen ? (
          <VersionList
            versions={versions}
            progress={isRunning ? exporting.progress : null}
            selectedId={shown?.id ?? null}
            onSelect={setChosenId}
            onHide={() => setIsListOpen(false)}
          />
        ) : null}
      </div>
    </div>
  );
}
