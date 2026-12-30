import { Image, type LucideIcon, Music, Video } from "lucide-react";
import { Button } from "../ui/button.tsx";
import { joinClasses } from "../ui/classes.ts";

const sheets: ReadonlyArray<{ readonly icon: LucideIcon; readonly className: string }> = [
  { icon: Image, className: "translate-x-3 -rotate-12" },
  { icon: Music, className: "z-10 -translate-y-1.5 text-accent-ink" },
  { icon: Video, className: "-translate-x-3 rotate-12" },
];

export function EmptyMedia({ onPick }: { onPick: () => void }) {
  return (
    <div className="m-auto grid justify-items-center gap-4 py-8 text-center">
      <div className="flex text-quiet" aria-hidden="true">
        {sheets.map(({ icon: Icon, className }) => (
          <span
            key={className}
            className={joinClasses(
              "grid size-12 place-items-center rounded-xl border border-edge bg-raised shadow-lg",
              className
            )}
          >
            <Icon size={20} strokeWidth={1.75} />
          </span>
        ))}
      </div>
      <p className="max-w-48 text-quiet">Drop videos, images and music here to use them</p>
      <Button size="small" onClick={onPick}>
        Choose files
      </Button>
    </div>
  );
}
