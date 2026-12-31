import type { ExportQuality, ExportState } from "@b0wer/contracts";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { call } from "../app/rpc.ts";
import { Button, buttonClasses } from "../ui/button.tsx";
import { useSession } from "./session.ts";

const qualities: ReadonlyArray<{
  readonly quality: ExportQuality;
  readonly name: string;
  readonly description: string;
}> = [
  { quality: "draft", name: "Draft", description: "Quick, to check timing" },
  { quality: "looks", name: "Good", description: "Looks right, smaller file" },
  { quality: "delivery", name: "Best", description: "For sharing. Takes the longest" },
];

const percent = (progress: number): string => `${Math.round(progress * 100)}%`;

function ExportProgress({ progress }: { progress: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Export progress"
      aria-valuenow={Math.round(progress * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 overflow-hidden rounded-full bg-selected"
    >
      <div style={{ width: percent(progress) }} className="h-full bg-accent transition-[width]" />
    </div>
  );
}

function LastExport({ state }: { state: ExportState }) {
  const { projectId } = useSession();
  if (state._tag === "Done") {
    return (
      <div className="flex items-center gap-2 border-t border-line pt-3">
        <span className="min-w-0 flex-1 truncate text-xs text-quiet" title={state.path}>
          {state.file}
        </span>
        <Button size="small" onClick={() => call((client) => client.RevealExport({ projectId }))}>
          Show file
        </Button>
      </div>
    );
  }
  return state._tag === "Failed" ? (
    <p role="alert" className="max-h-40 overflow-auto text-xs wrap-anywhere text-failed">
      {state.message}
    </p>
  ) : null;
}

function StartExport({ state }: { state: ExportState }) {
  const { projectId } = useSession();
  const [chosen, setChosen] = useState<ExportQuality>("looks");
  return (
    <>
      <div role="radiogroup" aria-label="Quality" className="grid gap-px">
        {qualities.map(({ quality, name, description }) => (
          <button
            key={quality}
            type="button"
            role="radio"
            aria-checked={quality === chosen}
            onClick={() => setChosen(quality)}
            className="rounded-md px-2 py-1.5 text-left transition-colors hover:bg-hover aria-checked:bg-selected"
          >
            {name}
            <span className="block text-xs text-quiet">{description}</span>
          </button>
        ))}
      </div>
      <Button
        variant="primary"
        onClick={() => call((client) => client.StartExport({ projectId, quality: chosen }))}
      >
        Export video
      </Button>
      <LastExport state={state} />
    </>
  );
}

export function ExportMenu({ isEmpty }: { isEmpty: boolean }) {
  const { projectId } = useSession();
  const state = useProjectState(({ exporting }) => exporting);
  const isRunning = state._tag === "Running";
  return (
    <Popover>
      <PopoverTrigger
        disabled={isEmpty}
        className={buttonClasses("primary", "control", "font-medium")}
      >
        {isRunning ? `Exporting ${percent(state.progress)}` : "Export"}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        aria-label="Export"
        className="z-50 grid w-72 gap-3 rounded-lg border border-line bg-floating p-3 text-ink shadow-lg outline-none"
      >
        {isRunning ? (
          <>
            <ExportProgress progress={state.progress} />
            <Button onClick={() => call((client) => client.CancelExport({ projectId }))}>
              Cancel export
            </Button>
          </>
        ) : (
          <StartExport state={state} />
        )}
      </PopoverContent>
    </Popover>
  );
}
