import type { Layout, TabName } from "@b0wer/contracts";
import { type PointerEvent as ReactPointerEvent, type RefObject, useState } from "react";
import { followPointer } from "../app/follow-pointer.ts";

export type Drop = "left" | "right" | "join";

export interface TabDrag {
  readonly tab: TabName;
  readonly x: number;
  readonly y: number;
  readonly drop: Drop | null;
  readonly side: "left" | "right";
}

const dragDistance = 5;

export const otherTab = (tab: TabName): TabName => (tab === "agent" ? "editing" : "agent");

const layoutAfter = (layout: Layout, tab: TabName, drop: Drop): Layout => {
  if (drop === "join") {
    return { ...layout, split: null, activeTab: tab };
  }
  const order: readonly [TabName, TabName] =
    drop === "left" ? [tab, otherTab(tab)] : [otherTab(tab), tab];
  return { ...layout, split: { order, ratio: 50 } };
};

export const useTabDrag = (
  panes: RefObject<HTMLElement | null>,
  layout: Layout,
  onLayout: (layout: Layout) => void
) => {
  const [drag, setDrag] = useState<TabDrag | null>(null);

  const dropAt = (tab: TabName, x: number, y: number): Pick<TabDrag, "drop" | "side"> => {
    const bounds = panes.current?.getBoundingClientRect();
    if (!bounds || x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      return { drop: null, side: "left" };
    }
    const { split } = layout;
    const across = ((x - bounds.left) / bounds.width) * 100;
    const side = across < (split?.ratio ?? 50) ? "left" : "right";
    if (!split) {
      return { drop: side, side };
    }
    const ownSide = split.order[0] === tab ? "left" : "right";
    return { drop: side === ownSide ? null : "join", side };
  };

  const pull = (start: ReactPointerEvent<HTMLElement>, tab: TabName) => {
    if (start.button !== 0) {
      return;
    }
    const at = (x: number, y: number): TabDrag => ({ tab, x, y, ...dropAt(tab, x, y) });
    const progress = { started: false };
    followPointer(
      start,
      ({ clientX, clientY }) => {
        progress.started ||=
          Math.hypot(clientX - start.clientX, clientY - start.clientY) > dragDistance;
        if (progress.started) {
          setDrag(at(clientX, clientY));
        }
      },
      ({ clientX, clientY }, wasCancelled) => {
        setDrag(null);
        const { drop } = at(clientX, clientY);
        if (progress.started && !wasCancelled && drop) {
          onLayout(layoutAfter(layout, tab, drop));
        }
      }
    );
  };

  return { drag, pull };
};
