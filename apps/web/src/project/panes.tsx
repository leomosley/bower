import type { Layout, ProjectSummary, TabName } from "@b0wer/contracts";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { followPointer } from "../app/follow-pointer.ts";
import { Chat } from "../chat/chat.tsx";
import { Editor } from "../editor/editor.tsx";
import { Exports } from "../exports/exports.tsx";
import { joinClasses } from "../ui/classes.ts";
import { TabStrip } from "../ui/tab-strip.tsx";
import { openTab, panesOf } from "./tab-layout.ts";
import { type TabDrag, useTabDrag } from "./use-tab-drag.ts";

const tabNames: Readonly<Record<TabName, string>> = {
  agent: "Agent",
  editing: "Editing",
  export: "Export",
};

const withinLimits = (ratio: number): number => Math.min(80, Math.max(20, ratio));

function DropTarget({ drag, layout }: { drag: TabDrag; layout: Layout }) {
  const ratio = layout.split?.ratio ?? 50;
  const bounds =
    drag.side === "left" ? { left: 0, width: `${ratio}%` } : { left: `${ratio}%`, right: 0 };
  return (
    <>
      {drag.drop ? (
        <div
          style={bounds}
          className="pointer-events-none absolute inset-y-0 z-20 grid place-items-center border-2 border-dashed border-accent bg-accent/18"
        />
      ) : null}
      <div
        style={{ left: drag.x + 8, top: drag.y + 8 }}
        className="pointer-events-none fixed z-30 rounded-md border border-edge bg-floating px-2 py-1 text-xs"
      >
        {tabNames[drag.tab]}
      </div>
    </>
  );
}

function TabContent({
  tab,
  project,
  layout,
  onLayout,
  isShown,
}: {
  tab: TabName;
  project: ProjectSummary;
  layout: Layout;
  onLayout: (layout: Layout) => void;
  isShown: boolean;
}) {
  switch (tab) {
    case "agent":
      return <Chat project={project} />;
    case "editing":
      return <Editor project={project} layout={layout} onLayout={onLayout} isShown={isShown} />;
    case "export":
      return <Exports project={project} isShown={isShown} />;
  }
}

export function Panes({
  project,
  tabs,
  layout,
  onLayout,
}: {
  project: ProjectSummary;
  tabs: ReadonlyArray<TabName>;
  layout: Layout;
  onLayout: (layout: Layout) => void;
}) {
  const { split } = layout;
  const container = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState<number | null>(null);
  const { drag, pull } = useTabDrag(container, layout, tabs, onLayout);
  const panes = panesOf(layout, tabs);
  const ratio = resizing ?? split?.ratio ?? 50;

  const setRatio = (next: number) => {
    if (split) {
      onLayout({ ...layout, split: { ...split, ratio: withinLimits(next) } });
    }
  };
  const resize = (start: PointerEvent<HTMLElement>) => {
    const ratioAt = (x: number) => {
      const bounds = container.current?.getBoundingClientRect();
      return bounds ? withinLimits(((x - bounds.left) / bounds.width) * 100) : ratio;
    };
    followPointer(
      start,
      ({ clientX }) => setResizing(ratioAt(clientX)),
      ({ clientX }, wasCancelled) => {
        setResizing(null);
        if (!wasCancelled) {
          setRatio(ratioAt(clientX));
        }
      }
    );
  };
  const resizeWithKeys = ({ key }: KeyboardEvent) => {
    const steps: Readonly<Record<string, number>> = { ArrowLeft: -2, ArrowRight: 2 };
    const step = steps[key];
    if (step) {
      setRatio(ratio + step);
    }
  };

  return (
    <div ref={container} className="relative flex min-w-0 flex-1">
      {tabs.map((tab) => {
        const pane = panes.find((one) => one.tabs.includes(tab));
        const isShown = pane?.shown === tab;
        const isFirst = split !== null && pane?.side === "left";
        return (
          <section
            key={tab}
            hidden={!isShown}
            style={{
              order: isFirst ? 0 : 2,
              flex: isFirst ? `0 0 ${ratio}%` : "1 1 0",
            }}
            className={joinClasses("min-w-0 flex-col bg-body", isShown && "flex")}
          >
            <TabStrip
              label="Open tabs"
              tabs={(pane?.tabs ?? []).map((value) => ({ value, name: tabNames[value] }))}
              isAtEdge={split === null || isFirst}
              active={tab}
              onSelect={(next) => onLayout(openTab(layout, next))}
              onPull={pull}
            />
            <TabContent
              tab={tab}
              project={project}
              layout={layout}
              onLayout={onLayout}
              isShown={isShown}
            />
          </section>
        );
      })}
      {split ? (
        <div
          role="separator"
          aria-label="Resize split"
          aria-orientation="vertical"
          aria-valuenow={Math.round(ratio)}
          aria-valuemin={20}
          aria-valuemax={80}
          tabIndex={0}
          onPointerDown={resize}
          onKeyDown={resizeWithKeys}
          data-resizing={resizing !== null || undefined}
          className="split-line order-1"
        />
      ) : null}
      {drag ? <div className="absolute inset-0 z-10" /> : null}
      {resizing !== null ? <div className="absolute inset-0 z-10 cursor-col-resize" /> : null}
      {drag ? <DropTarget drag={drag} layout={layout} /> : null}
    </div>
  );
}
