import type { ProjectSummary } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { NameField } from "../ui/name-field.tsx";

export function ProjectTitle({ project: { id, name, group } }: { project: ProjectSummary }) {
  const projects = useShell((shell) => shell.projects);
  return (
    <NameField
      label="Project name"
      name={name}
      otherNames={projects
        .filter((other) => other.id !== id && other.group === group)
        .map((other) => other.name)}
      takenMessage={
        group ? `Another project in ${group} has that name` : "Another project has that name"
      }
      onRename={(next) =>
        void call((client) => client.RenameProject({ projectId: id, name: next }))
      }
    />
  );
}
