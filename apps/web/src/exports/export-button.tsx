import {
  type ExportSettings as Settings,
  type ExportState,
  highestSettings,
  type ProjectSummary,
} from "@b0wer/contracts";
import { Popover, PopoverContent } from "@ui-sdk/react/popover";
import { type MouseEvent, useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { call } from "../app/rpc.ts";
import { Button, type ButtonVariant } from "../ui/button.tsx";
import { ExportSettings } from "./export-settings.tsx";
import { percentLabel } from "./labels.ts";

interface HeaderAction {
  readonly name: string;
  readonly variant: ButtonVariant;
  readonly disabled: boolean;
  readonly hint?: string;
  readonly run: () => void;
}

const settingsHint = "Right click for export settings";

const actionFor = (
  { id: projectId, work, content, finished, isExported }: ProjectSummary,
  exporting: ExportState,
  startExport: () => void,
  onOpenExports: () => void
): HeaderAction => {
  const setFinished = (next: boolean) =>
    void call((client) => client.SetFinished({ projectId, finished: next }));
  if (exporting._tag === "Running") {
    return {
      name: `Exporting ${percentLabel(exporting.progress)}`,
      variant: "outline",
      disabled: false,
      run: onOpenExports,
    };
  }
  if (finished) {
    return {
      name: "Reopen project",
      variant: "outline",
      disabled: false,
      run: () => setFinished(false),
    };
  }
  if (isExported) {
    return {
      name: "Finish project",
      variant: "primary",
      disabled: work !== null,
      hint: settingsHint,
      run: () => setFinished(true),
    };
  }
  return {
    name: "Export",
    variant: "primary",
    disabled: !content || content.duration === 0,
    hint: settingsHint,
    run: startExport,
  };
};

export function ExportButton({
  project,
  onOpenExports,
}: {
  project: ProjectSummary;
  onOpenExports: () => void;
}) {
  const { id: projectId, content } = project;
  const exporting = useProjectState((state) => state.exporting);
  const [button, setButton] = useState<HTMLDivElement | null>(null);
  const [isChoosing, setIsChoosing] = useState(false);
  const canExport = exporting._tag !== "Running" && content !== null && content.duration > 0;

  const startExport = (settings: Settings) => {
    setIsChoosing(false);
    void call((client) => client.StartExport({ projectId, settings }));
    onOpenExports();
  };
  const openSettings = (event: MouseEvent) => {
    event.preventDefault();
    setIsChoosing(canExport);
  };
  const { name, variant, disabled, hint, run } = actionFor(
    project,
    exporting,
    () => startExport(highestSettings),
    onOpenExports
  );

  return (
    <Popover open={isChoosing} onOpenChange={setIsChoosing}>
      <div ref={setButton} onContextMenu={openSettings} className="ml-auto flex shrink-0">
        <Button
          variant={variant}
          size="control"
          disabled={disabled}
          title={hint}
          onClick={run}
          className="font-medium tabular-nums"
        >
          {name}
        </Button>
      </div>
      <PopoverContent
        side="bottom"
        align="end"
        anchor={button}
        aria-label="Export settings"
        className="z-50 grid w-60 gap-3 rounded-lg border border-line bg-floating p-3 text-ink shadow-lg outline-none"
      >
        <ExportSettings onExport={startExport} />
      </PopoverContent>
    </Popover>
  );
}
