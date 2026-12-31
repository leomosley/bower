import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { followPointer } from "../../app/follow-pointer.ts";
import { joinClasses } from "../../ui/classes.ts";
import { type NumberFormat, readNumber, shownNumber } from "./number-format.ts";

const pixelsPerStep = 4;

export function NumberInput({
  label,
  value,
  min = -Infinity,
  max = Infinity,
  step = 1,
  format = "plain",
  className,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  format?: NumberFormat | undefined;
  className?: string;
  onCommit: (value: number) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const read = () => (typed === null ? null : readNumber(typed, format));
  const commit = (next: number | null) => {
    setTyped(null);
    if (next !== null && next !== value) {
      onCommit(Math.min(max, Math.max(min, next)));
    }
  };
  const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const direction = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (direction) {
      event.preventDefault();
      commit((read() ?? value) + direction * step * (event.shiftKey ? 10 : 1));
    }
    if (event.key === "Enter") {
      commit(read());
    }
    if (event.key === "Escape") {
      setTyped(null);
    }
  };
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      value={typed ?? shownNumber(value, format)}
      onFocus={({ target }) => target.select()}
      onChange={({ target }) => setTyped(target.value)}
      onKeyDown={handleKey}
      onBlur={() => (typed === null ? undefined : commit(read()))}
      className={joinClasses(
        "min-w-0 bg-transparent text-right text-xs tabular-nums outline-none",
        className
      )}
    />
  );
}

export function NumberField({
  label,
  value,
  min = -Infinity,
  max = Infinity,
  step = 1,
  format,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  format?: NumberFormat;
  onCommit: (value: number) => void;
}) {
  const [scrubbed, setScrubbed] = useState<number | null>(null);
  const scrub = (start: PointerEvent<HTMLElement>) => {
    const valueAt = (x: number) => {
      const steps = Math.round((x - start.clientX) / pixelsPerStep);
      return Math.min(max, Math.max(min, value + steps * step));
    };
    followPointer(
      start,
      ({ clientX }) => setScrubbed(valueAt(clientX)),
      ({ clientX }, wasCancelled) => {
        setScrubbed(null);
        const next = valueAt(clientX);
        if (!wasCancelled && next !== value) {
          onCommit(next);
        }
      }
    );
  };
  return (
    <div className="flex h-7 min-w-0 items-center gap-1 rounded-md bg-field pr-2 text-xs focus-within:ring-1 focus-within:ring-accent">
      <span
        onPointerDown={scrub}
        className="flex h-full shrink-0 cursor-ew-resize touch-none items-center pl-2 text-quiet select-none hover:text-ink"
      >
        {label}
      </span>
      <NumberInput
        label={label}
        value={scrubbed ?? value}
        min={min}
        max={max}
        step={step}
        format={format}
        className="flex-1"
        onCommit={onCommit}
      />
    </div>
  );
}
