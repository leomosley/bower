import { isConnected } from "@b0wer/contracts";
import { useShell } from "../app/shell.ts";
import { useCreateProject } from "../app/use-create-project.ts";
import { LinkButton } from "../ui/button.tsx";
import { ConnectAgent } from "./connect-agent.tsx";

export function Home() {
  const needsAgent = useShell(
    ({ agents }) =>
      !agents.some(isConnected) && !agents.some(({ phase }) => phase._tag === "Checking")
  );
  const createProject = useCreateProject();
  if (needsAgent) {
    return (
      <main className="flex min-w-0 flex-1 bg-body">
        <ConnectAgent />
      </main>
    );
  }
  return (
    <main className="grid min-w-0 flex-1 place-items-center bg-body p-6">
      <p>
        Select a project or{" "}
        <LinkButton onClick={() => createProject()}>create a new one</LinkButton>
      </p>
    </main>
  );
}
