import type { EditorState, Layout, ProjectSummary } from "@b0wer/contracts";
import { useEffect, useRef, useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { useStore } from "../app/store.ts";
import { Inspector } from "./inspector/inspector.tsx";
import { Preview } from "./preview.tsx";
import { createSession, EditorSessionContext, useSession } from "./session.ts";
import { Timeline } from "./timeline.tsx";
import { TimelineResizer, useTimelineShare } from "./timeline-resizer.tsx";
import { Toolbar } from "./toolbar.tsx";
import { useShortcuts } from "./use-shortcuts.ts";

function Problem({ editor: { problem } }: { editor: EditorState }) {
  const pictureProblem = useStore(useSession().pictureProblem, (value) => value);
  const message = problem ?? pictureProblem;
  return message ? (
    <p
      role="alert"
      className="max-h-24 overflow-auto border-b border-line px-3 py-2 text-xs wrap-anywhere text-failed"
    >
      {message}
    </p>
  ) : null;
}

function EditorView({
  editor,
  project,
  layout,
  onLayout,
  isShown,
}: {
  editor: EditorState;
  project: ProjectSummary;
  layout: Layout;
  onLayout: (layout: Layout) => void;
  isShown: boolean;
}) {
  const { composition } = editor;
  const session = useSession();
  const root = useRef<HTMLDivElement>(null);
  const { share, setShare, saveShare } = useTimelineShare(layout, onLayout);
  useShortcuts(root, session, composition);
  useEffect(() => {
    if (!isShown) {
      session.pause();
    }
  }, [isShown, session]);
  return (
    <div ref={root} tabIndex={-1} className="@container flex min-h-0 flex-1 flex-col outline-none">
      <Problem editor={editor} />
      <div
        style={{ flexGrow: 100 - share }}
        className="flex min-h-0 basis-0 flex-col @editor:flex-row"
      >
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <Preview composition={composition} onPick={() => root.current?.focus()} />
          {composition.clips.length === 0 ? (
            <p className="pointer-events-none absolute inset-0 grid place-items-center text-quiet">
              Drag media onto the timeline or ask the agent
            </p>
          ) : null}
        </div>
        <Inspector composition={composition} />
      </div>
      <TimelineResizer area={root} share={share} onResize={setShare} onSave={saveShare} />
      <Toolbar editor={editor} />
      <div style={{ flexGrow: share }} className="flex min-h-0 basis-0">
        <Timeline editor={editor} project={project} />
      </div>
    </div>
  );
}

export function Editor({
  project,
  layout,
  onLayout,
  isShown,
}: {
  project: ProjectSummary;
  layout: Layout;
  onLayout: (layout: Layout) => void;
  isShown: boolean;
}) {
  const [session] = useState(() => createSession(project.id));
  const editor = useProjectState((state) => state.editor);
  return editor ? (
    <EditorSessionContext value={session}>
      <EditorView
        editor={editor}
        project={project}
        layout={layout}
        onLayout={onLayout}
        isShown={isShown}
      />
    </EditorSessionContext>
  ) : null;
}
