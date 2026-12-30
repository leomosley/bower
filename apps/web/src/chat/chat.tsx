import { isConnected, type ProjectSummary } from "@b0wer/contracts";
import { useProjectState } from "../app/project-state.ts";
import { useShell } from "../app/shell.ts";
import { ConnectAgent } from "../home/connect-agent.tsx";
import { Composer } from "./composer.tsx";
import { Messages } from "./messages.tsx";

export function Chat({ project }: { project: ProjectSummary }) {
  const hasAgent = useShell(({ agents }) => agents.some(isConnected));
  const isChecking = useShell(({ agents }) =>
    agents.some(({ phase }) => phase._tag === "Checking")
  );
  const isTurnOpen = useProjectState(({ chat }) =>
    (chat ?? []).some(({ content }) => content._tag === "Turn" && content.endedAt === null)
  );
  if (!hasAgent && !isChecking) {
    return <ConnectAgent />;
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col pb-5">
      <Messages project={project} />
      <Composer project={project} isWaiting={isTurnOpen} />
    </div>
  );
}
