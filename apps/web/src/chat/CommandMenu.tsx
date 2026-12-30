import type { Command } from "./commands.ts";

export function CommandMenu({
  commands,
  highlighted,
  isWorking,
  onRun,
}: {
  commands: ReadonlyArray<Command>;
  highlighted: number;
  isWorking: boolean;
  onRun: (command: Command) => void;
}) {
  return (
    <div
      role="listbox"
      aria-label="Commands"
      className="absolute inset-x-0 bottom-full mb-2 grid rounded-lg border border-line bg-floating p-1"
    >
      {commands.map((command, index) => {
        const { name, description, icon: Icon } = command;
        return (
          <button
            key={name}
            type="button"
            role="option"
            aria-selected={index === highlighted}
            disabled={isWorking}
            onClick={() => onRun(command)}
            className="flex min-h-7 items-center gap-2 rounded-[4px] px-2 py-1 text-left hover:bg-selected disabled:text-dim aria-selected:bg-selected"
          >
            <Icon size={14} aria-hidden="true" />
            {name}
            <span className="truncate text-xs text-quiet">
              {isWorking ? "Wait for the agent to stop first" : description}
            </span>
          </button>
        );
      })}
    </div>
  );
}
