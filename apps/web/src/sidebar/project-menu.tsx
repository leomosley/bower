import type { ProjectSummary } from "@b0wer/contracts";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@ui-sdk/react/menu";
import { ChevronRight, Copy, Folder, FolderInput, FolderPlus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { useCreateProject } from "../app/use-create-project.ts";
import { menuClasses, menuItemClasses } from "../ui/classes.ts";
import { GroupIcon } from "./group-icon.tsx";
import { NewGroupDialog } from "./new-group-dialog.tsx";

const useOtherGroups = (current: string | null): ReadonlyArray<string> => {
  const projects = useShell((shell) => shell.projects);
  const groups = new Set(projects.flatMap(({ group }) => (group ? [group] : [])));
  return [...groups].filter((group) => group !== current).toSorted();
};

function GroupItems({
  current,
  onMove,
  onNewGroup,
}: {
  current: string | null;
  onMove: (group: string | null) => void;
  onNewGroup: () => void;
}) {
  const others = useOtherGroups(current);
  return (
    <>
      {others.map((group) => (
        <MenuItem key={group} className={menuItemClasses} onSelect={() => onMove(group)}>
          <GroupIcon group={group} />
          <span className="truncate">{group}</span>
        </MenuItem>
      ))}
      {current ? (
        <MenuItem className={menuItemClasses} onSelect={() => onMove(null)}>
          <Folder size={16} strokeWidth={1.75} aria-hidden="true" />
          No group
        </MenuItem>
      ) : null}
      {current || others.length > 0 ? <MenuSeparator className="my-1 h-px bg-line" /> : null}
      <MenuItem className={menuItemClasses} onSelect={onNewGroup}>
        <FolderPlus size={16} strokeWidth={1.75} aria-hidden="true" />
        New group
      </MenuItem>
    </>
  );
}

export function ProjectMenu({
  project: { id: projectId, group, missing, work },
  className,
  children,
}: {
  project: ProjectSummary;
  className: string;
  children: ReactNode;
}) {
  const createProject = useCreateProject();
  const [isNamingGroup, setNamingGroup] = useState(false);
  const duplicate = () => createProject({ from: projectId, ...(group ? { group } : {}) });
  const move = (next: string | null) =>
    void call((client) => client.MoveProject({ projectId, group: next }));
  return (
    <>
      <Menu>
        <MenuContextTrigger className={className}>{children}</MenuContextTrigger>
        <MenuContent className={menuClasses}>
          <MenuItem className={menuItemClasses} disabled={missing} onSelect={duplicate}>
            <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
            Duplicate
          </MenuItem>
          <MenuSub>
            <MenuSubTrigger className={menuItemClasses} disabled={missing || work !== null}>
              <FolderInput size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="flex-1">Move to group</span>
              <ChevronRight size={14} aria-hidden="true" />
            </MenuSubTrigger>
            <MenuSubContent className={menuClasses}>
              <GroupItems current={group} onMove={move} onNewGroup={() => setNamingGroup(true)} />
            </MenuSubContent>
          </MenuSub>
        </MenuContent>
      </Menu>
      <NewGroupDialog open={isNamingGroup} onCreate={move} onClose={() => setNamingGroup(false)} />
    </>
  );
}
