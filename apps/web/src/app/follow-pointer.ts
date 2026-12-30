import type { PointerEvent as ReactPointerEvent } from "react";

interface Pointer {
  readonly clientX: number;
  readonly clientY: number;
  readonly altKey: boolean;
}

export const followPointer = (
  start: ReactPointerEvent<HTMLElement>,
  onMove: (pointer: Pointer) => void,
  onEnd: (pointer: Pointer, wasCancelled: boolean) => void
): void => {
  const { pointerId } = start;
  const target: HTMLElement = start.currentTarget;
  const stop = new AbortController();
  const { signal } = stop;
  const end = (pointer: Pointer, wasCancelled: boolean) => {
    stop.abort();
    onEnd(pointer, wasCancelled);
  };
  target.setPointerCapture(pointerId);
  target.addEventListener("pointermove", onMove, { signal });
  target.addEventListener("pointerup", (event) => end(event, false), { signal });
  target.addEventListener("pointercancel", (event) => end(event, true), { signal });
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        end(start, true);
      }
    },
    { signal, capture: true }
  );
};
