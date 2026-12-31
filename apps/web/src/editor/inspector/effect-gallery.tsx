import type { EffectUse } from "@b0wer/contracts";
import { Plus, Sparkles } from "lucide-react";

export interface EffectChoice {
  readonly name: string;
  readonly use: EffectUse;
}

export function EffectPicture({ picture, className }: { picture?: string; className: string }) {
  return picture ? (
    <img src={picture} alt="" draggable={false} className={`object-cover ${className}`} />
  ) : (
    <span className={`grid place-items-center bg-field text-dim ${className}`}>
      <Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}

function EffectTile({
  choice: { name },
  picture,
  onTry,
  onLeave,
  onAdd,
}: {
  choice: EffectChoice;
  picture: string | undefined;
  onTry: () => void;
  onLeave: () => void;
  onAdd: () => void;
}) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        title={`Add ${name}`}
        onPointerEnter={onTry}
        onPointerLeave={onLeave}
        onClick={onAdd}
        className="group grid w-full gap-1 rounded-md text-left"
      >
        <span className="relative block overflow-hidden rounded-md">
          <EffectPicture {...(picture ? { picture } : {})} className="aspect-4/3 w-full" />
          <span className="absolute inset-0 rounded-md border border-line transition-colors group-hover:border-accent" />
          <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-accent text-on-accent opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Plus size={12} strokeWidth={2.25} aria-hidden="true" />
          </span>
        </span>
        <span className="truncate text-xs text-quiet transition-colors group-hover:text-ink">
          {name}
        </span>
      </button>
    </li>
  );
}

export function EffectGallery({
  label,
  choices,
  pictures,
  onTry,
  onLeave,
  onAdd,
}: {
  label: string;
  choices: ReadonlyArray<EffectChoice>;
  pictures: Readonly<Record<string, string>>;
  onTry: (use: EffectUse) => void;
  onLeave: () => void;
  onAdd: (use: EffectUse) => void;
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-3 gap-x-1.5 gap-y-2">
      {choices.map((choice) => (
        <EffectTile
          key={choice.use.id}
          choice={choice}
          picture={pictures[choice.use.id]}
          onTry={() => onTry(choice.use)}
          onLeave={onLeave}
          onAdd={() => onAdd(choice.use)}
        />
      ))}
    </ul>
  );
}
