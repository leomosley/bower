import { GripVertical } from "lucide-react";
import type { PointerEvent } from "react";
import { joinClasses } from "./classes.ts";

export function TabStrip<Value extends string>({
  label,
  tabs,
  active,
  isAtEdge = false,
  onSelect,
  onPull,
}: {
  label: string;
  tabs: ReadonlyArray<{ readonly value: Value; readonly name: string; readonly count?: number }>;
  active: Value;
  isAtEdge?: boolean;
  onSelect: (value: Value) => void;
  onPull?: (event: PointerEvent<HTMLElement>, value: Value) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={joinClasses("flex h-tab-strip shrink-0 bg-background", !isAtEdge && "pl-tab-foot")}
    >
      {tabs.map(({ value, name, count }, index) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={value === active}
          data-at-edge={(isAtEdge && index === 0) || undefined}
          onClick={() => onSelect(value)}
          onPointerDown={onPull ? (event) => onPull(event, value) : undefined}
          className={joinClasses(
            "flex items-center pr-3 text-xs font-medium text-quiet select-none hover:text-ink aria-selected:tab-open aria-selected:text-ink",
            onPull ? "touch-none gap-0.5 pl-1.5" : "gap-1.5 pl-3"
          )}
        >
          {onPull ? <GripVertical size={12} aria-hidden="true" className="text-dim" /> : null}
          {name}
          {count === undefined ? null : (
            <span className="font-normal text-quiet tabular-nums">{count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
