import type { ProjectSummary, TabName } from "@b0wer/contracts";
import { useProjectState } from "../app/project-state.ts";

const workTabs: ReadonlyArray<TabName> = ["agent", "editing"];
const allTabs: ReadonlyArray<TabName> = [...workTabs, "export"];

export const useTabs = ({ exports }: ProjectSummary): ReadonlyArray<TabName> => {
  const hasExported = useProjectState(({ exporting }) => exporting._tag !== "Idle");
  return hasExported || exports.length > 0 ? allTabs : workTabs;
};
