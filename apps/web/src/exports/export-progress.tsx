import { call } from "../app/rpc.ts";
import { Button } from "../ui/button.tsx";
import { percentLabel } from "./labels.ts";

export function ExportProgress({ projectId, progress }: { projectId: string; progress: number }) {
  return (
    <div className="m-auto grid w-60 gap-3 text-center">
      <p className="text-base font-medium tabular-nums">Exporting {percentLabel(progress)}</p>
      <div
        role="progressbar"
        aria-label="Export progress"
        aria-valuenow={Math.round(progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 overflow-hidden rounded-full bg-selected"
      >
        <div
          style={{ width: percentLabel(progress) }}
          className="h-full bg-accent transition-[width]"
        />
      </div>
      <Button
        variant="subtle"
        size="control"
        className="justify-self-center"
        onClick={() => call((client) => client.CancelExport({ projectId }))}
      >
        Cancel
      </Button>
    </div>
  );
}
