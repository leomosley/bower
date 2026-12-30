import { memo } from "react";
import { rulerHeight } from "./rows.ts";

const steps: ReadonlyArray<number> = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const smallestGap = 70;

const markLabel = (time: number): string => {
  const minutes = Math.floor(time / 60);
  const seconds = Number((time % 60).toFixed(2));
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
};

export const Ruler = memo(function Ruler({ width, zoom }: { width: number; zoom: number }) {
  const step = steps.find((candidate) => candidate * zoom >= smallestGap) ?? 600;
  const marks = Array.from(
    { length: Math.ceil(width / (step * zoom)) },
    (_, index) => index * step
  );
  return (
    <div style={{ height: rulerHeight }} className="relative border-b border-line">
      {marks.map((time) => (
        <span
          key={time}
          style={{ left: time * zoom }}
          className="absolute inset-y-0 border-l border-line pt-1 pl-1.5 text-xs text-dim tabular-nums select-none"
        >
          {markLabel(time)}
        </span>
      ))}
    </div>
  );
});
