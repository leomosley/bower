import {
  type ContentShape,
  isConnected,
  type ProjectSummary,
  type WorkKind,
} from "@b0wer/contracts";
import { Link } from "@tanstack/react-router";
import { Check, Undo2 } from "lucide-react";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { AgentLogo } from "../ui/agent-logo.tsx";
import { joinClasses } from "../ui/classes.ts";
import { aspectLabel, lengthLabel } from "./content-labels.ts";
import { GroupIcon } from "./group-icon.tsx";
import { ProjectMenu } from "./project-menu.tsx";
import { Age, ProjectStatus, WorkSpinner } from "./project-status.tsx";

const workNames: Readonly<Record<WorkKind, string>> = {
  editing: "Agent is editing",
  compacting: "Compacting context",
  rendering: "Rendering video",
};

const detailOf = ({ work, missing }: ProjectSummary, hasAgent: boolean): string => {
  if (work) {
    return workNames[work.kind];
  }
  if (missing) {
    return "Files missing";
  }
  return hasAgent ? "" : "No agent";
};

function ContentFacts({ content }: { content: ContentShape }) {
  return (
    <span className="flex gap-1.5 tabular-nums">
      <span title="Aspect ratio">{aspectLabel(content)}</span>
      <span aria-hidden="true">·</span>
      <span title="Length">{lengthLabel(content.duration)}</span>
    </span>
  );
}

function CardIcon({ isWorking, hasAgent }: { isWorking: boolean; hasAgent: boolean }) {
  if (isWorking) {
    return <WorkSpinner />;
  }
  return hasAgent ? <AgentLogo className="size-3.5" /> : null;
}

function GroupLabel({ group }: { group: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      <GroupIcon group={group} />
      <span className="truncate text-xs text-dim">{group}</span>
    </span>
  );
}

const rowClasses = (isSelected: boolean) =>
  joinClasses(
    "group relative shrink-0 rounded-md transition-colors",
    isSelected ? "bg-selected" : "hover:bg-hover"
  );

const finishClasses =
  "absolute top-2 right-1 flex h-5 items-center gap-1 px-1.5 text-xs text-quiet opacity-0 group-hover:opacity-100 hover:text-ink focus-visible:opacity-100";

const slotClasses =
  "shrink-0 group-hover:opacity-0 group-has-[[data-finish]:focus-visible]:opacity-0";

const setFinished = (projectId: string, finished: boolean) =>
  call((client) => client.SetFinished({ projectId, finished }));

export function ProjectCard({
  project,
  isSelected,
}: {
  project: ProjectSummary;
  isSelected: boolean;
}) {
  const { id, name, group, work, notice, layout, content } = project;
  const hasAgent = useShell(({ agents }) => agents.some(isConnected));
  const isQuiet = !isSelected && !notice;
  const detail = detailOf(project, hasAgent);
  const title = (
    <span
      className={joinClasses(
        "min-w-0 flex-1 truncate group-hover:text-ink",
        isQuiet ? "text-ink/80" : "font-medium"
      )}
    >
      {name}
    </span>
  );
  return (
    <ProjectMenu project={project} className={joinClasses(rowClasses(isSelected), "my-0.5")}>
      <Link
        to="/projects/$projectId/$tab"
        params={{ projectId: id, tab: layout.activeTab }}
        className={joinClasses(
          "grid content-center gap-0.5 rounded-md px-row",
          group ? "h-19.5" : "h-13.5"
        )}
      >
        <span className="flex h-5 min-w-0 items-center gap-1.5">
          {group ? <GroupLabel group={group} /> : title}
          <span className={work ? "shrink-0" : slotClasses}>
            <ProjectStatus project={project} />
          </span>
        </span>
        {group ? <span className="mt-0.5 flex h-5 min-w-0 items-center">{title}</span> : null}
        <span className="flex h-4 items-center gap-1.5 text-xs text-dim">
          {content ? <ContentFacts content={content} /> : null}
          <span className="flex-1 truncate text-right">{detail}</span>
          <CardIcon isWorking={work !== null} hasAgent={hasAgent} />
        </span>
      </Link>
      {work ? null : (
        <button
          type="button"
          data-finish
          className={finishClasses}
          onClick={() => setFinished(id, true)}
        >
          <Check size={14} aria-hidden="true" />
          Finish
        </button>
      )}
    </ProjectMenu>
  );
}

export function FinishedRow({
  project,
  isSelected,
}: {
  project: ProjectSummary;
  isSelected: boolean;
}) {
  const { id, name, group, movedAt, layout } = project;
  return (
    <ProjectMenu project={project} className={rowClasses(isSelected)}>
      <Link
        to="/projects/$projectId/$tab"
        params={{ projectId: id, tab: layout.activeTab }}
        className="flex h-9 items-center gap-2.5 rounded-md px-row"
      >
        {group ? (
          <span title={group}>
            <GroupIcon
              group={group}
              className="opacity-40 grayscale transition-opacity group-focus-within:opacity-100 group-focus-within:grayscale-0 group-hover:opacity-100 group-hover:grayscale-0"
            />
          </span>
        ) : null}
        <span
          className={joinClasses(
            "flex-1 truncate group-hover:text-ink",
            isSelected ? "text-ink" : "text-dim"
          )}
        >
          {name}
        </span>
        <span className={slotClasses}>
          <Age since={movedAt} />
        </span>
      </Link>
      <button
        type="button"
        data-finish
        aria-label="Move out of Finished"
        title="Move out of Finished"
        className={finishClasses}
        onClick={() => setFinished(id, false)}
      >
        <Undo2 size={14} aria-hidden="true" />
      </button>
    </ProjectMenu>
  );
}
