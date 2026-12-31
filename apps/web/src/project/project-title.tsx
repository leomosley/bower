import type { ProjectSummary } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { NameField } from "../ui/name-field.tsx";

export function ProjectTitle({ project: { id, name } }: { project: ProjectSummary }) {
  const projects = useShell((shell) => shell.projects);
  return (
    <NameField
      label="Project name"
      name={name}
      otherNames={projects.filter((other) => other.id !== id).map((other) => other.name)}
      takenMessage="Another project has that name"
      onRename={(next) =>
        void call((client) => client.RenameProject({ projectId: id, name: next }))
      }
    />
  );
}
