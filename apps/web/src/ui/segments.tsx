import type { LucideIcon } from "lucide-react";

export function Segments<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{
    readonly value: Value;
    readonly name: string;
    readonly icon?: LucideIcon;
  }>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col rounded-md bg-field p-0.5"
    >
      {options.map(({ value: option, name, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          aria-label={name}
          title={Icon ? name : undefined}
          onClick={() => onChange(option)}
          className="grid h-6 min-w-0 place-items-center truncate rounded-sm text-xs text-quiet transition-colors hover:text-ink aria-pressed:bg-selected aria-pressed:text-ink"
        >
          {Icon ? <Icon size={14} strokeWidth={1.75} aria-hidden="true" /> : name}
        </button>
      ))}
    </div>
  );
}
