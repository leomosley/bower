import type { ProjectSummary } from "@b0wer/contracts";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@ui-sdk/react/menu";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { AgentLogo } from "../ui/agent-logo.tsx";
import { buttonClasses } from "../ui/button.tsx";
import { joinClasses, menuClasses, menuItemClasses } from "../ui/classes.ts";

export function ModelMenu({ project: { id: projectId, model } }: { project: ProjectSummary }) {
  const models = useShell(({ agents }) => agents[0]?.models ?? []);
  const current = models.find(({ id }) => id === (model ?? "default")) ?? models[0];
  return (
    <Menu>
      <MenuTrigger
        aria-label="Model"
        title={current?.name}
        className={buttonClasses("plain", "control")}
      >
        <AgentLogo className="size-3.5" />
        <span className="hidden @composer:inline">{current?.name ?? "Claude"}</span>
      </MenuTrigger>
      <MenuContent side="top" align="end" className={joinClasses(menuClasses, "w-72")}>
        <MenuRadioGroup
          value={current?.id ?? ""}
          onValueChange={(next: string) =>
            void call((client) => client.SetModel({ projectId, model: next }))
          }
        >
          {models.map(({ id, name, description }) => (
            <MenuRadioItem closeOnSelect key={id} value={id} className={menuItemClasses}>
              <AgentLogo className="size-3.5" />
              <span>
                {name}
                <span className="block text-xs text-quiet">{description}</span>
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
