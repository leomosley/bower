import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import { joinClasses } from "../../ui/classes.ts";

export const inputClasses =
  "h-7 w-full min-w-0 rounded-md border border-line bg-raised px-2 text-xs outline-none focus:border-edge";

export function Section({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="grid gap-2 border-b border-line px-3 py-3">
      <header className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="font-medium">{title}</h3>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-xs text-quiet">
      <span className="truncate">{label}</span>
      <span className="flex min-w-0 items-center gap-1 text-ink">{children}</span>
    </label>
  );
}

const readNumber = (typed: string): number | null => {
  const value = Number.parseFloat(typed);
  return Number.isFinite(value) ? value : null;
};

const shownNumber = (value: number): string => String(Math.round(value * 1000) / 1000);

export function NumberInput({
  label,
  value,
  min = -Infinity,
  max = Infinity,
  step = 1,
  className,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  onCommit: (value: number) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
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
      commit((readNumber(typed ?? "") ?? value) + direction * step * (event.shiftKey ? 10 : 1));
    }
    if (event.key === "Enter") {
      commit(readNumber(typed ?? ""));
    }
    if (event.key === "Escape") {
      setTyped(null);
    }
  };
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      value={typed ?? shownNumber(value)}
      onChange={({ target }) => setTyped(target.value)}
      onKeyDown={handleKey}
      onBlur={() => (typed === null ? undefined : commit(readNumber(typed)))}
      className={joinClasses(inputClasses, "tabular-nums", className)}
    />
  );
}

export interface Range {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export function RangeInput({
  label,
  value,
  range: { min, max, step },
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  range: Range;
  onChange: (value: number) => void;
  onCommit: (value: number) => void;
}) {
  return (
    <>
      <Slider
        value={Math.min(max, Math.max(min, value))}
        min={min}
        max={max}
        step={step}
        onValueChange={onChange}
        onValueCommit={onCommit}
        className="min-w-0 flex-1"
      >
        <SliderControl className="flex h-7 touch-none items-center">
          <SliderTrack className="relative h-1 w-full rounded-full bg-edge">
            <SliderIndicator className="h-full rounded-full bg-accent" />
            <SliderThumb
              aria-label={label}
              className="size-3 rounded-full border border-edge bg-ink"
            />
          </SliderTrack>
        </SliderControl>
      </Slider>
      <NumberInput
        label={`${label} value`}
        value={value}
        min={min}
        max={max}
        step={step}
        className="!w-14 shrink-0"
        onCommit={onCommit}
      />
    </>
  );
}

export function SelectInput<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: ReadonlyArray<{ readonly value: Value; readonly name: string }>;
  onChange: (value: Value) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={({ target }) => {
        const chosen = options.find((option) => option.value === target.value);
        if (chosen) {
          onChange(chosen.value);
        }
      }}
      className={joinClasses(inputClasses, "px-1")}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value} className="bg-floating">
          {option.name}
        </option>
      ))}
    </select>
  );
}

export function ColorInput({
  label,
  value,
  onChange,
  onCommit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
}) {
  return (
    <input
      type="color"
      aria-label={label}
      value={value}
      onChange={({ target }) => onChange(target.value)}
      onBlur={({ target }) => onCommit(target.value)}
      className="h-7 w-full cursor-pointer rounded-md border border-line bg-raised p-1"
    />
  );
}
