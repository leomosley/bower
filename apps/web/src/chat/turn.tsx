import { Check, ChevronRight, CircleDashed, type LucideIcon, X } from "lucide-react";
import { memo, useState } from "react";
import type { ActivityStatus } from "@b0wer/contracts";
import { durationLabel, useNow } from "../app/time.ts";
import { joinClasses } from "../ui/classes.ts";
import { type ChatBlock, type ContentOf, splitReply, type Step } from "./blocks.ts";
import { Markdown } from "./markdown.tsx";
import { ApprovalRequest, QuestionsRequest } from "./requests.tsx";

const statusIcons: Readonly<Record<ActivityStatus, { icon: LucideIcon; color: string }>> = {
  running: { icon: CircleDashed, color: "text-accent-ink" },
  done: { icon: Check, color: "text-dim" },
  failed: { icon: X, color: "text-failed" },
};

function ActivityLine({ content: { title, detail, status } }: { content: ContentOf<"Activity"> }) {
  const { icon: Icon, color } = statusIcons[status];
  return (
    <p className="flex min-w-0 items-center gap-2 text-quiet">
      <Icon size={14} className={joinClasses("shrink-0", color)} aria-label={status} />
      <span className="shrink-0">{title}</span>
      <span className="truncate text-xs text-dim" title={detail}>
        {detail}
      </span>
    </p>
  );
}

function StepView({ step: { id, content }, projectId }: { step: Step; projectId: string }) {
  switch (content._tag) {
    case "Assistant":
      return <Markdown text={content.text} />;
    case "Activity":
      return <ActivityLine content={content} />;
    case "Approval":
      return <ApprovalRequest projectId={projectId} itemId={id} content={content} />;
    case "Questions":
      return <QuestionsRequest projectId={projectId} itemId={id} content={content} />;
  }
}

function Steps({ steps, projectId }: { steps: ReadonlyArray<Step>; projectId: string }) {
  return steps.map((step) => <StepView key={step.id} step={step} projectId={projectId} />);
}

function WorkingFor({ since }: { since: number }) {
  const now = useNow(1000);
  return (
    <p className="text-xs text-quiet tabular-nums">Working for {durationLabel(now - since)}</p>
  );
}

function RunningTurn({
  steps,
  startedAt,
  projectId,
}: {
  steps: ReadonlyArray<Step>;
  startedAt: number;
  projectId: string;
}) {
  const isWaiting = steps.some(
    ({ content }) =>
      (content._tag === "Approval" && content.decision === null) ||
      (content._tag === "Questions" && content.answers === null)
  );
  return (
    <>
      <Steps steps={steps} projectId={projectId} />
      {isWaiting ? null : <WorkingFor since={startedAt} />}
    </>
  );
}

function EndedTurn({
  steps,
  worked,
  content: { stopped, error },
  projectId,
}: {
  steps: ReadonlyArray<Step>;
  worked: number;
  content: ContentOf<"Turn">;
  projectId: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const { work, reply } = splitReply(steps);
  return (
    <>
      <button
        type="button"
        disabled={work.length === 0}
        aria-expanded={isOpen}
        onClick={() => setOpen((open) => !open)}
        className="flex items-center gap-1 border-b border-line pb-2 text-left text-xs text-quiet transition-colors enabled:hover:text-ink"
      >
        Worked for {durationLabel(worked)}
        {work.length > 0 ? (
          <ChevronRight
            size={12}
            aria-hidden="true"
            className={joinClasses("transition-transform", isOpen && "rotate-90")}
          />
        ) : null}
      </button>
      {isOpen ? <Steps steps={work} projectId={projectId} /> : null}
      <Steps steps={reply} projectId={projectId} />
      {stopped ? <p className="text-xs text-quiet">You stopped this response</p> : null}
      {error ? (
        <p role="alert" className="wrap-anywhere whitespace-pre-wrap text-failed">
          {error}
        </p>
      ) : null}
    </>
  );
}

export const Turn = memo(function Turn({
  block: { startedAt, content, steps },
  projectId,
}: {
  block: Extract<ChatBlock, { type: "turn" }>;
  projectId: string;
}) {
  return (
    <div className="grid min-w-0 gap-3 *:min-w-0">
      {content.endedAt === null ? (
        <RunningTurn steps={steps} startedAt={startedAt} projectId={projectId} />
      ) : (
        <EndedTurn
          steps={steps}
          worked={content.endedAt - startedAt}
          content={content}
          projectId={projectId}
        />
      )}
    </div>
  );
});
