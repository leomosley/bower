import { joinClasses } from "../ui/classes.ts";
import { groupColor, groupMonogram } from "./group-identity.ts";

export function GroupIcon({ group, className }: { group: string; className?: string }) {
  const monogram = groupMonogram(group);
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={joinClasses(
        "size-4 shrink-0 overflow-hidden rounded-[25%] bg-current/14 font-mono select-none",
        groupColor(group),
        className
      )}
    >
      <text
        x="8"
        y="10.8"
        textAnchor="middle"
        fill="currentColor"
        fontSize="8.25"
        fontWeight="700"
        textLength={[...monogram].length === 1 ? 6 : 12}
        lengthAdjust="spacingAndGlyphs"
        textRendering="geometricPrecision"
      >
        {monogram}
      </text>
    </svg>
  );
}
