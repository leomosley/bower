import { type RefObject, useEffect, useState } from "react";
import type { PixelRange } from "./filmstrip.tsx";

const step = 512;

export const useVisibleRange = (
  scroller: RefObject<HTMLElement | null>,
  space: number
): PixelRange => {
  const [firstStep, setFirstStep] = useState(0);
  useEffect(() => {
    const element = scroller.current;
    if (!element) {
      return;
    }
    const follow = () => setFirstStep(Math.floor(element.scrollLeft / step));
    follow();
    element.addEventListener("scroll", follow, { passive: true });
    return () => element.removeEventListener("scroll", follow);
  }, [scroller]);
  return { from: firstStep * step, to: (firstStep + 1) * step + space };
};
