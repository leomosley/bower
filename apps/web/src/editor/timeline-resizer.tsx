import type { Layout } from "@b0wer/contracts";
import { type KeyboardEvent, type PointerEvent, type RefObject, useState } from "react";
import { followPointer } from "../app/follow-pointer.ts";

const smallestShare = 20;
const largestShare = 70;
const usualShare = 38;

const withinLimits = (share: number): number =>
  Math.min(largestShare, Math.max(smallestShare, share));

export const useTimelineShare = (layout: Layout, onLayout: (layout: Layout) => void) => {
  const [resizing, setShare] = useState<number | null>(null);
  return {
    share: resizing ?? layout.timelineShare ?? usualShare,
    setShare,
    saveShare: (share: number) => {
      setShare(null);
      onLayout({ ...layout, timelineShare: share });
    },
  };
};

export function TimelineResizer({
  area,
  share,
  onResize,
  onSave,
}: {
  area: RefObject<HTMLElement | null>;
  share: number;
  onResize: (share: number | null) => void;
  onSave: (share: number) => void;
}) {
  const [isResizing, setResizing] = useState(false);
  const resize = (start: PointerEvent<HTMLElement>) => {
    const shareAt = (y: number) => {
      const height = area.current?.clientHeight;
      return height ? withinLimits(share + ((start.clientY - y) / height) * 100) : share;
    };
    setResizing(true);
    followPointer(
      start,
      ({ clientY }) => onResize(shareAt(clientY)),
      ({ clientY }, wasCancelled) => {
        setResizing(false);
        if (wasCancelled) {
          onResize(null);
          return;
        }
        onSave(shareAt(clientY));
      }
    );
  };
  const resizeWithKeys = (event: KeyboardEvent) => {
    const step = { ArrowUp: 2, ArrowDown: -2 }[event.key];
    if (step) {
      event.preventDefault();
      onSave(withinLimits(share + step));
    }
  };
  return (
    <div
      role="separator"
      aria-label="Resize the timeline"
      aria-orientation="horizontal"
      aria-valuenow={Math.round(share)}
      aria-valuemin={smallestShare}
      aria-valuemax={largestShare}
      tabIndex={0}
      onPointerDown={resize}
      onKeyDown={resizeWithKeys}
      data-resizing={isResizing || undefined}
      className="stack-line"
    />
  );
}
