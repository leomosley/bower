import type { ProjectSummary } from "@b0wer/contracts";
import { type KeyboardEvent, useState } from "react";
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
      <input
        aria-label="Project name"
        aria-invalid={isTaken}
        value={typed ?? name}
        onFocus={() => setTyped(name)}
        onChange={({ target }) => setTyped(target.value)}
        onBlur={leave}
        onKeyDown={handleKey}
        className="-ml-[7px] w-80 min-w-0 rounded-md border border-transparent px-1.5 py-1 font-medium outline-none hover:border-line focus:border-line aria-invalid:border-failed"
      />
      <span role="alert" className="shrink-0 text-xs text-failed">
        {isTaken ? "Another project has that name" : ""}
      </span>
    </>
  );
}
