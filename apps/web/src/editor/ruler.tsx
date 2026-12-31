import { memo } from "react";

const steps: ReadonlyArray<number> = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const smallestGap = 76;
const ticksPerStep = 5;

const markLabel = (time: number): string => {
  const minutes = Math.floor(time / 60);
  const seconds = Number((time % 60).toFixed(2));
  const [whole = "0", part] = String(seconds).split(".");
  return `${minutes}:${whole.padStart(2, "0")}${part ? `.${part}` : ""}`;
};

export const Ruler = memo(function Ruler({ width, zoom }: { width: number; zoom: number }) {
  const step = steps.find((candidate) => candidate * zoom >= smallestGap) ?? 600;
  const tickGap = (step * zoom) / ticksPerStep;
  const marks = Array.from(
    { length: Math.ceil(width / (step * zoom)) },
    (_, index) => index * step
  );
  return (
    <div className="relative h-full">
      <div
        style={{
          backgroundImage: "linear-gradient(to right, var(--edge) 1px, transparent 1px)",
          backgroundSize: `${tickGap}px 100%`,
        }}
        className="absolute inset-x-0 bottom-0 h-1"
      />
      {marks.map((time) => (
        <span
          key={time}
          style={{ left: time * zoom }}
          className="absolute inset-y-0 pl-1.5 text-xs text-dim tabular-nums select-none before:absolute before:bottom-0 before:left-0 before:h-2.5 before:w-px before:bg-edge"
        >
          {markLabel(time)}
        </span>
      ))}
    </div>
  );
});
