import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";
import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileNameOf, sameName } from "./names.ts";

export const groupOf = (projectsFolder: string, projectPath: string): string | null => {
  const folder = dirname(projectPath);
  return dirname(folder) === projectsFolder ? basename(folder) : null;
};

const foldersIn = (folder: string): ReadonlyArray<string> =>
  readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name);

export const resolveGroup = Effect.fn("resolveGroup")(function* (
  projectsFolder: string,
  given: string
) {
  const wanted = given.trim();
  if (wanted === "" || fileNameOf(wanted) !== wanted) {
    return yield* new BowerError({ message: `"${given}" can't be used as a group name` });
  }
  const group = foldersIn(projectsFolder).find((name) => sameName(name, wanted)) ?? wanted;
  if (existsSync(join(projectsFolder, group, "index.html"))) {
    return yield* new BowerError({ message: `${group} is a project, not a group` });
  }
  return group;
});
