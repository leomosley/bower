import { useEffect, useLayoutEffect, useRef } from "react";
import { useStore } from "../app/store.ts";
import type { EditorSession } from "./session.ts";

export const smallestZoom = 2;
export const largestZoom = 400;

export const limitZoom = (zoom: number): number =>
  Math.min(largestZoom, Math.max(smallestZoom, zoom));

const spareSpace = 48;

export const zoomToFit = ({ zoom, timelineSpace }: EditorSession, duration: number): void =>
  zoom.set(() => limitZoom((timelineSpace.get() - spareSpace) / Math.max(1, duration)));

export const useTimelineZoom = (session: EditorSession) => {
  const scroller = useRef<HTMLDivElement>(null);
  const zoom = useStore(session.zoom, (value) => value);
  const space = useStore(session.timelineSpace, (value) => value);
  const shownZoom = useRef(zoom);

  useEffect(() => {
    const element = scroller.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => session.timelineSpace.set(() => element.clientWidth));
    observer.observe(element);
    const zoomWithWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        session.zoom.set((value) => limitZoom(value * Math.exp(-event.deltaY / 300)));
      }
    };
    element.addEventListener("wheel", zoomWithWheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", zoomWithWheel);
    };
  }, [session]);

  useLayoutEffect(() => {
    const element = scroller.current;
    const before = shownZoom.current;
    shownZoom.current = zoom;
    if (element && before !== zoom) {
      const time = session.time.get();
      element.scrollLeft += time * (zoom - before);
    }
  }, [zoom, session]);

  return { scroller, zoom, space };
};
