import type { ProjectSummary } from "@b0wer/contracts";

export type Shelf = "input" | "working" | "finished";

export const shelfOf = ({ work, notice, finished }: ProjectSummary): Shelf => {
  if (work) {
    return "working";
  }
  return finished && notice !== "input" ? "finished" : "input";
};

export const projectsOn = (
  projects: ReadonlyArray<ProjectSummary>,
  shelf: Shelf
): ReadonlyArray<ProjectSummary> =>
  projects
    .filter((project) => shelfOf(project) === shelf)
    .toSorted((left, right) => right.movedAt - left.movedAt);
