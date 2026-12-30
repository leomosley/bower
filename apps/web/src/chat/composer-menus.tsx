import type { PermissionLevel, ProjectSummary } from "@b0wer/contracts";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@ui-sdk/react/menu";
import { Lock, type LucideIcon, PenLine, ShieldCheck, ShieldOff } from "lucide-react";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { AgentLogo } from "../ui/agent-logo.tsx";
import { buttonClasses } from "../ui/button.tsx";
import { joinClasses, menuClasses, menuItemClasses } from "../ui/classes.ts";

const permissions: ReadonlyArray<{
  readonly level: PermissionLevel;
  readonly name: string;
  readonly description: string;
  readonly icon: LucideIcon;
}> = [
  {
    level: "supervised",
    name: "Supervised",
    description: "Ask before commands and file changes.",
    icon: Lock,
  },
  {
    level: "acceptEdits",
    name: "Auto-accept edits",
    description: "Approve edits, ask before other actions.",
    icon: PenLine,
  },
  {
    level: "auto",
    name: "Auto",
    description: "Claude approves routine actions and asks about risky ones.",
    icon: ShieldCheck,
  },
  {
    level: "full",
    name: "Full access",
    description: "Allow commands and edits without asking.",
    icon: ShieldOff,
  },
];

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

export function PermissionMenu({
  project: { id: projectId, permission },
}: {
  project: ProjectSummary;
}) {
  const current = permissions.find(({ level }) => level === permission);
  const CurrentIcon = current?.icon ?? Lock;
  return (
    <Menu>
      <MenuTrigger
        aria-label="Permissions"
        title={current?.name}
        className={buttonClasses("plain", "control")}
      >
        <CurrentIcon size={14} strokeWidth={1.75} aria-hidden="true" />
        <span className="hidden @composer:inline">{current?.name}</span>
      </MenuTrigger>
      <MenuContent side="top" align="end" className={joinClasses(menuClasses, "w-72")}>
        <MenuRadioGroup
          value={permission}
          onValueChange={(next: string) => {
            const chosen = permissions.find(({ level }) => level === next);
            if (chosen) {
              void call((client) => client.SetPermission({ projectId, permission: chosen.level }));
            }
          }}
        >
          {permissions.map(({ level, name, description, icon: Icon }) => (
            <MenuRadioItem closeOnSelect key={level} value={level} className={menuItemClasses}>
              <Icon size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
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
