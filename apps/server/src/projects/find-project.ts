import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";
import { existsSync, realpathSync } from "node:fs";
import { isAbsolute, sep } from "node:path";
import { sameName } from "./names.ts";

export interface Findable {
  readonly id: string;
  readonly name: string;
  readonly group: string | null;
  readonly path: string;
}

const realPath = (path: string): string => (existsSync(path) ? realpathSync(path) : path);

const fullName = ({ name, group }: Findable): string => (group ? `${group}/${name}` : name);

const findByFolder = (projects: ReadonlyArray<Findable>, folder: string) => {
  const inside = realPath(folder);
  return projects.find(({ path }) => `${inside}${sep}`.startsWith(`${realPath(path)}${sep}`));
};

export const findProject = Effect.fn("findProject")(function* (
  projects: ReadonlyArray<Findable>,
  reference: string,
  nearGroup?: string
) {
  if (isAbsolute(reference)) {
    const found = findByFolder(projects, reference);
    return found
      ? found.id
      : yield* new BowerError({
          message: "This folder is not in a project. Go to a project's folder or use --project.",
        });
  }
  const named = projects.filter(
    (project) =>
      project.id === reference ||
      sameName(project.name, reference) ||
      sameName(fullName(project), reference)
  );
  const near = named.filter(({ group }) => nearGroup && group && sameName(group, nearGroup));
  const [found, ...others] = near.length > 0 ? near : named;
  if (!found) {
    return yield* new BowerError({ message: `There is no project called ${reference}` });
  }
  if (others.length > 0) {
    return yield* new BowerError({
      message: `Several projects are called ${reference}. Use one of these ids: ${named.map((project) => `${project.id} (${fullName(project)})`).join(", ")}`,
    });
  }
  return found.id;
});
