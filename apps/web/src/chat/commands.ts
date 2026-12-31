import { Eraser, type LucideIcon, Minimize2 } from "lucide-react";
import { call } from "../app/rpc.ts";

export interface Command {
  readonly name: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly run: (projectId: string) => Promise<unknown>;
}

const commands: ReadonlyArray<Command> = [
  {
    name: "/compact",
    description: "Summarise the conversation so far to free up context",
    icon: Minimize2,
    run: (projectId) => call((client) => client.CompactContext({ projectId })),
  },
  {
    name: "/clear",
    description: "Start again with empty context. Earlier messages stay visible",
    icon: Eraser,
    run: (projectId) => call((client) => client.ClearContext({ projectId })),
  },
];

export const commandsFor = (text: string): ReadonlyArray<Command> =>
  text.startsWith("/") ? commands.filter(({ name }) => name.startsWith(text.trim())) : [];
