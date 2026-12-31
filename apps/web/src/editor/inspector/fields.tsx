import { Slider, SliderControl, SliderThumb, SliderTrack } from "@ui-sdk/react/slider";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { joinClasses } from "../../ui/classes.ts";
import { NumberInput } from "./number-input.tsx";
import type { NumberFormat } from "./number-format.ts";

export const inputClasses =
  "h-7 w-full min-w-0 rounded-md bg-field px-2 text-xs outline-none focus:ring-1 focus:ring-accent";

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
    <section aria-label={title} className="grid grid-cols-1 gap-1.5">
      <header className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-quiet">{title}</h3>
        {actions}
      </header>
      {children}
    </section>
  );
}

const columnClasses = { 2: "grid-cols-2", 3: "grid-cols-3" } as const;

export function FieldGrid({
  columns = 2,
  children,
}: {
  columns?: keyof typeof columnClasses;
  children: ReactNode;
}) {
  return <div className={joinClasses("grid gap-1.5", columnClasses[columns])}>{children}</div>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex h-7 min-w-0 items-center justify-between gap-3 rounded-md bg-field px-2 text-xs">
      <span className="shrink-0 text-quiet">{label}</span>
      {children}
    </label>
  );
}

export interface Range {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly format?: NumberFormat;
}

const shareOf = (value: number, { min, max }: Range): number =>
  Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

const filledPart = (value: number, range: Range) => {
  const origin = shareOf(0, range);
  const end = shareOf(value, range);
  return { left: `${Math.min(origin, end)}%`, width: `${Math.abs(end - origin)}%` };
};

export function RangeInput({
  label,
  value,
  range,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  range: Range;
  onChange: (value: number) => void;
  onCommit: (value: number) => void;
}) {
  const { min, max, step, format } = range;
  return (
    <div className="group/range relative h-7 min-w-0 flex-1 overflow-hidden rounded-md bg-field text-xs has-[input:focus-visible]:ring-1 has-[input:focus-visible]:ring-accent">
      <Slider
        value={Math.min(max, Math.max(min, value))}
        min={min}
        max={max}
        step={step}
        onValueChange={onChange}
        onValueCommit={onCommit}
        className="size-full"
      >
        <SliderControl className="size-full cursor-ew-resize touch-none">
          <SliderTrack className="relative size-full">
            <span style={filledPart(value, range)} className="absolute inset-y-0 bg-selected" />
            <SliderThumb
              aria-label={label}
              className="h-4 w-0.5 rounded-full bg-accent transition-[height] group-hover/range:h-5"
            />
          </SliderTrack>
        </SliderControl>
      </Slider>
      <span className="pointer-events-none absolute inset-y-0 left-2 flex max-w-3/5 items-center">
        <span className="truncate">{label}</span>
      </span>
      <NumberInput
        label={`${label} value`}
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        className="absolute inset-y-0 right-0 w-14 pr-2"
        onCommit={onCommit}
      />
    </div>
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
    <span className="relative block min-w-0 flex-1">
      <select
        aria-label={label}
        value={value}
        onChange={({ target }) => {
          const chosen = options.find((option) => option.value === target.value);
          if (chosen) {
            onChange(chosen.value);
          }
        }}
        className={joinClasses(inputClasses, "appearance-none truncate pr-6")}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-floating">
            {option.name}
          </option>
        ))}
      </select>
      <ChevronDown
        size={12}
        aria-hidden="true"
        className="pointer-events-none absolute top-2 right-2 text-dim"
      />
    </span>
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
    <span className="flex items-center gap-2">
      <span className="text-quiet tabular-nums">{value.replace("#", "")}</span>
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={({ target }) => onChange(target.value)}
        onBlur={({ target }) => onCommit(target.value)}
        className="size-4 cursor-pointer appearance-none overflow-hidden rounded-sm outline outline-line [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
      />
    </span>
  );
}
