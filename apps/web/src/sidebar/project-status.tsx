import type { Notice, ProjectSummary, Work } from "@b0wer/contracts";
import { CircleAlert, CircleCheck, CircleDashed, CircleHelp, type LucideIcon } from "lucide-react";
import { ageLabel, durationLabel, useNow } from "../app/time.ts";
import { joinClasses } from "../ui/classes.ts";

const statusClasses = "flex items-center gap-1 text-xs font-medium tabular-nums";

const notices: Readonly<Record<Notice, { name: string; icon: LucideIcon; color: string }>> = {
  ready: { name: "Ready", icon: CircleCheck, color: "text-ready" },
  input: { name: "Input", icon: CircleHelp, color: "text-input" },
  failed: { name: "Failed", icon: CircleAlert, color: "text-failed" },
};

function WorkingStatus({ work: { startedAt } }: { work: Work }) {
  const now = useNow(1000);
  return (
    <span className={joinClasses(statusClasses, "text-accent-ink")}>
      Working {durationLabel(now - startedAt)}
    </span>
  );
}

export function WorkSpinner() {
  return (
    <CircleDashed
      size={14}
      aria-hidden="true"
      className="shrink-0 text-accent-ink motion-safe:animate-spin"
    />
  );
}

export function Age({ since }: { since: number }) {
  const now = useNow(30_000);
  return <span className="text-xs text-dim tabular-nums">{ageLabel(since, now)}</span>;
}

export function ProjectStatus({ project }: { project: ProjectSummary }) {
  const { work, notice, changedAt } = project;
  if (work) {
    return <WorkingStatus work={work} />;
  }
  if (!notice) {
    return <Age since={changedAt} />;
  }
  const { name, icon: Icon, color } = notices[notice];
  return (
    <span className={joinClasses(statusClasses, color)}>
      <Icon size={14} aria-hidden="true" />
      {name}
    </span>
  );
}
