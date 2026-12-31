import type { MediaItem } from "@b0wer/contracts";
import { Check, Music, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { lengthLabel } from "../sidebar/content-labels.ts";
import { joinClasses } from "../ui/classes.ts";
import { mediaDragType, mediaKindDragType } from "./add-files.ts";
import { MediaPicture, RemoveButton } from "./media-tile.tsx";

interface MediaAction {
  readonly label: string;
  readonly run: () => void;
}

export interface MediaActions {
  readonly remove: MediaAction | null;
  readonly add: MediaAction | "added" | null;
}

function AddMark({ add, className }: { add: MediaActions["add"]; className?: string }) {
  if (add === null) {
    return null;
  }
  if (add === "added") {
    return (
      <span
        role="img"
        aria-label="In this project"
        title="In this project"
        className={joinClasses(
          "grid size-6 place-items-center rounded-full bg-floating text-accent-ink",
          className
        )}
      >
        <Check size={14} strokeWidth={2.25} aria-hidden="true" />
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={add.label}
      title="Add to this project"
      onClick={add.run}
      className={joinClasses(
        "grid size-6 place-items-center rounded-full bg-accent text-on-accent transition-colors hover:bg-accent-hover",
        className
      )}
    >
      <Plus size={14} strokeWidth={2.25} aria-hidden="true" />
    </button>
  );
}

function OpenButton({
  item: { id, name, kind },
  isDraggable,
  onPreview,
  className,
  children,
}: {
  item: MediaItem;
  isDraggable: boolean;
  onPreview: (mediaId: string) => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={name}
      draggable={isDraggable}
      onDragStart={({ dataTransfer }) => {
        dataTransfer.setData(mediaDragType, id);
        dataTransfer.setData(mediaKindDragType(kind), id);
      }}
      onClick={() => onPreview(id)}
      className={className}
    >
      {children}
    </button>
  );
}

function PictureCard({
  item,
  actions: { add, remove },
  isDraggable,
  onPreview,
}: {
  item: MediaItem;
  actions: MediaActions;
  isDraggable: boolean;
  onPreview: (mediaId: string) => void;
}) {
  const { name, kind, duration, missing } = item;
  return (
    <li className="group relative min-w-0">
      <OpenButton
        item={item}
        isDraggable={isDraggable}
        onPreview={onPreview}
        className="grid w-full gap-1.5 rounded-lg text-left"
      >
        <span className="relative">
          <MediaPicture item={item} className="aspect-square rounded-lg" />
          <span className="absolute inset-0 rounded-lg border border-line transition-colors group-hover:border-edge" />
          {kind === "video" && duration !== null && !missing ? (
            <span className="absolute bottom-1.5 left-1.5 rounded-sm bg-stage/70 px-1.5 text-xs text-on-art tabular-nums">
              {lengthLabel(duration)}
            </span>
          ) : null}
        </span>
        <span className="truncate text-xs text-quiet transition-colors group-hover:text-ink">
          {name}
        </span>
      </OpenButton>
      <span className="pointer-events-none absolute inset-x-0 top-0 aspect-square *:pointer-events-auto">
        {remove ? (
          <RemoveButton
            label={remove.label}
            onClick={remove.run}
            className="absolute top-1.5 right-1.5"
          />
        ) : null}
        <AddMark add={add} className="absolute right-1.5 bottom-1.5" />
      </span>
    </li>
  );
}

function SongRow({
  item,
  actions: { add, remove },
  isDraggable,
  onPreview,
}: {
  item: MediaItem;
  actions: MediaActions;
  isDraggable: boolean;
  onPreview: (mediaId: string) => void;
}) {
  const { name, duration, missing } = item;
  return (
    <li className="group -mx-1.5 flex items-center gap-2 rounded-lg pr-2 transition-colors hover:bg-hover">
      <OpenButton
        item={item}
        isDraggable={isDraggable}
        onPreview={onPreview}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-2 text-left"
      >
        <span
          className={joinClasses(
            "grid size-9 shrink-0 place-items-center rounded-md",
            missing
              ? "border border-dashed border-failed text-failed"
              : "bg-selected text-accent-ink"
          )}
        >
          <Music size={16} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <span className="grid min-w-0">
          <span className="truncate font-medium">{name}</span>
          <span className={joinClasses("text-xs", missing ? "text-failed" : "text-quiet")}>
            {missing ? "File missing" : lengthLabel(duration ?? 0)}
          </span>
        </span>
      </OpenButton>
      {remove ? <RemoveButton label={remove.label} onClick={remove.run} /> : null}
      <AddMark add={add} className="shrink-0" />
    </li>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return count === 0 ? null : (
    <section aria-label={title} className="grid gap-2">
      <h3 className="flex text-xs font-medium text-quiet">
        <span className="flex-1">{title}</span>
        <span className="tabular-nums">{count}</span>
      </h3>
      {children}
    </section>
  );
}

export function MediaGallery<Item extends MediaItem>({
  items,
  actionsFor,
  isDraggable = false,
  onPreview,
}: {
  items: ReadonlyArray<Item>;
  actionsFor: (item: Item) => MediaActions;
  isDraggable?: boolean;
  onPreview: (mediaId: string) => void;
}) {
  const songs = items.filter(({ kind }) => kind === "audio");
  const pictures = items.filter(({ kind }) => kind !== "audio");
  return (
    <>
      <Group title="Music" count={songs.length}>
        <ul className="grid">
          {songs.map((item) => (
            <SongRow
              key={item.id}
              item={item}
              actions={actionsFor(item)}
              isDraggable={isDraggable}
              onPreview={onPreview}
            />
          ))}
        </ul>
      </Group>
      <Group title="Videos and images" count={pictures.length}>
        <ul className="grid grid-cols-2 gap-x-2 gap-y-3">
          {pictures.map((item) => (
            <PictureCard
              key={item.id}
              item={item}
              actions={actionsFor(item)}
              isDraggable={isDraggable}
              onPreview={onPreview}
            />
          ))}
        </ul>
      </Group>
    </>
  );
}
