import type { Agent } from "@b0wer/contracts";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { AgentLogo } from "../ui/agent-logo.tsx";
import { Button } from "../ui/button.tsx";
import { Toggle } from "../ui/toggle.tsx";
import { AgentSetup } from "./agent-setup.tsx";

const detailOf = ({ phase }: Agent, isSettingUp: boolean): string => {
  switch (phase._tag) {
    case "Checking":
      return "Checking";
    case "NotSetUp":
      return isSettingUp ? "Step 2 of 2" : "Not set up";
    case "Installing":
    case "InstallFailed":
      return "Step 1 of 2";
    case "SigningIn":
      return "Step 2 of 2";
    case "Ready":
      return phase.account;
  }
};

function AgentRow({ agent }: { agent: Agent }) {
  const [hasStarted, setStarted] = useState(false);
  const { phase } = agent;
  const isBusy = ["Installing", "InstallFailed", "SigningIn"].includes(phase._tag);
  const canSignIn = phase._tag === "NotSetUp" && phase.installed && hasStarted;
  const isSettingUp = isBusy || canSignIn;
  const canStart = phase._tag === "NotSetUp" && !isSettingUp;

  const start = () => {
    setStarted(true);
    if (phase._tag === "NotSetUp" && !phase.installed) {
      void call((client) => client.SetUpAgent());
    }
  };
  const cancel = () => {
    setStarted(false);
    void call((client) => client.CancelAgentSetup());
  };

  return (
    <>
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <AgentLogo className="size-[22px]" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{agent.name}</p>
          <p className="truncate text-xs text-quiet">{detailOf(agent, isSettingUp)}</p>
        </div>
        {canStart ? (
          <Button variant="primary" onClick={start}>
            Set up
          </Button>
        ) : null}
        {isSettingUp ? <Button onClick={cancel}>Cancel</Button> : null}
        {phase._tag === "Ready" ? (
          <>
            <span className="flex items-center gap-1 text-xs font-medium text-ready">
              <CircleCheck size={14} aria-hidden="true" />
              Ready
            </span>
            <Toggle
              label={`Use ${agent.name}`}
              checked={agent.enabled}
              onChange={(enabled) => call((client) => client.SetAgentEnabled({ enabled }))}
            />
          </>
        ) : null}
      </div>
      {isSettingUp ? <AgentSetup agent={agent} /> : null}
    </>
  );
}

export function AgentSettings() {
  const agents = useShell((shell) => shell.agents);
  return agents.map((agent) => <AgentRow key={agent.id} agent={agent} />);
}
