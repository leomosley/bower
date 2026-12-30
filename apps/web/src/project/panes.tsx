import type { Layout, ProjectSummary, TabName } from "@b0wer/contracts";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { followPointer } from "../app/follow-pointer.ts";
import { Chat } from "../chat/chat.tsx";
import { Editor } from "../editor/editor.tsx";
import { joinClasses } from "../ui/classes.ts";
import { type TabDrag, useTabDrag } from "./use-tab-drag.ts";

const tabs: ReadonlyArray<TabName> = ["agent", "editing"];
const tabNames: Readonly<Record<TabName, string>> = { agent: "Agent", editing: "Editing" };

const withinLimits = (ratio: number): number => Math.min(80, Math.max(20, ratio));

function TabStrip({
  shown,
  active,
  onSelect,
  onPull,
}: {
  shown: ReadonlyArray<TabName>;
  active: TabName;
  onSelect: (tab: TabName) => void;
  onPull: (event: PointerEvent<HTMLElement>, tab: TabName) => void;
}) {
  return (
    <div role="tablist" className="flex h-tab-strip shrink-0 bg-background px-5 pt-2">
      {shown.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={tab === active}
          onClick={() => onSelect(tab)}
          onPointerDown={(event) => onPull(event, tab)}
          className="group/tab min-w-32 touch-none px-1.5 text-xs font-medium text-quiet select-none hover:text-ink aria-selected:tab-open aria-selected:text-ink"
        >
          <span className="flex h-6 items-center rounded-md px-3 transition-colors group-hover/tab:bg-body group-aria-selected/tab:bg-transparent">
            {tabNames[tab]}
          </span>
        </button>
      ))}
    </div>
  );
}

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

export function Panes({
  project,
  layout,
  onLayout,
}: {
  project: ProjectSummary;
  layout: Layout;
  onLayout: (layout: Layout) => void;
}) {
  const { split, activeTab } = layout;
  const container = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState<number | null>(null);
  const { drag, pull } = useTabDrag(container, layout, onLayout);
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
        const isFirst = split?.order[0] === tab;
        const isShown = split !== null || tab === activeTab;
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
              shown={split ? [tab] : tabs}
              active={tab}
              onSelect={(next) => onLayout({ ...layout, activeTab: next })}
              onPull={pull}
            />
            {tab === "agent" ? (
              <Chat project={project} />
            ) : (
              <Editor project={project} isShown={isShown} />
            )}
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
          className="order-1 w-[7px] shrink-0 cursor-col-resize touch-none border-x border-line transition-colors hover:bg-edge"
        />
      ) : null}
      {drag || resizing !== null ? <div className="absolute inset-0 z-10" /> : null}
      {drag ? <DropTarget drag={drag} layout={layout} /> : null}
    </div>
  );
}
