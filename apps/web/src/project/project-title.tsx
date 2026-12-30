import type { ProjectSummary } from "@b0wer/contracts";
import { Pencil } from "lucide-react";
import { type FocusEvent, type KeyboardEvent, useState } from "react";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";

const nameKey = (name: string): string => name.trim().toLowerCase();

export function ProjectTitle({ project: { id, name } }: { project: ProjectSummary }) {
  const [typed, setTyped] = useState<string | null>(null);
  const isTaken = useShell(
    ({ projects }) =>
      typed !== null &&
      projects.some((other) => other.id !== id && nameKey(other.name) === nameKey(typed))
  );

  const start = ({ currentTarget }: FocusEvent<HTMLInputElement>) => {
    setTyped(name);
    currentTarget.select();
  };
  const leave = () => {
    const next = typed?.trim() ?? "";
    setTyped(null);
    if (next !== "" && next !== name && !isTaken) {
      void call((client) => client.RenameProject({ projectId: id, name: next }));
    }
  };
  const handleKey = ({ key, currentTarget }: KeyboardEvent<HTMLInputElement>) => {
    if (key === "Enter" && !isTaken) {
      currentTarget.blur();
    }
    if (key === "Escape") {
      setTyped(null);
      requestAnimationFrame(() => currentTarget.blur());
    }
  };

  return (
    <>
      <label
        title="Rename project"
        className="flex h-7 min-w-0 cursor-text items-center gap-1.5 rounded-md border border-line bg-raised px-2 text-quiet transition-colors focus-within:border-accent not-focus-within:hover:border-edge hover:text-ink has-aria-invalid:border-failed"
      >
        <input
          aria-label="Project name"
          aria-invalid={isTaken}
          value={typed ?? name}
          onFocus={start}
          onChange={({ target }) => setTyped(target.value)}
          onBlur={leave}
          onKeyDown={handleKey}
          className="field-sizing-content max-w-80 min-w-10 font-medium text-ink outline-none"
        />
        <Pencil size={12} aria-hidden="true" className="shrink-0" />
      </label>
      <span role="alert" className="shrink-0 text-xs text-failed">
        {isTaken ? "Another project has that name" : ""}
      </span>
    </>
  );
}
