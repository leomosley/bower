import { joinClasses } from "./classes.ts";

export function Choices<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ readonly value: Value; readonly name: string }>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={joinClasses(
            "h-7 rounded-md border border-line px-2 transition-colors hover:bg-hover",
            "aria-pressed:bg-selected"
          )}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
