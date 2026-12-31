import type { ProjectSummary } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import { Button } from "../ui/button.tsx";

export function MissingProject({ project: { id, path } }: { project: ProjectSummary }) {
  return (
    <div className="grid flex-1 place-content-center justify-items-center gap-3 bg-body p-6 text-center">
      <p className="font-medium">The files of this project are missing</p>
      <p className="max-w-md text-xs wrap-anywhere text-quiet">They were at {path}</p>
      <Button
        variant="primary"
        onClick={() => call((client) => client.LocateProject({ projectId: id }))}
      >
        Find the folder
      </Button>
    </div>
  );
}
