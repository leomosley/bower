import { Link } from "@tanstack/react-router";
import { useShell } from "../app/shell.ts";
import { AgentLogo } from "../ui/agent-logo.tsx";

export function ConnectAgent() {
  const agents = useShell((shell) => shell.agents);
  return (
    <div className="grid flex-1 place-items-center p-6">
      <Link
        to="/settings/agents"
        className="grid justify-items-center gap-4 rounded-xl px-8 py-6 font-medium transition-colors hover:bg-hover"
      >
        <span className="flex pl-4">
          {agents.map(({ id }) => (
            <span
              key={id}
              className="-ml-3 grid size-13 place-items-center rounded-full border-2 border-background bg-floating"
            >
              <AgentLogo className="size-[26px]" />
            </span>
          ))}
        </span>
        <span>Connect an agent</span>
      </Link>
    </div>
  );
}
