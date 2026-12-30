import { isKeyed } from "@b0wer/composition/params";
import type { Clip, ClipKind, Song } from "@b0wer/contracts";
import { Box, Image, type LucideIcon, Music, Sparkles, Type, Video } from "lucide-react";
import type { PointerEvent } from "react";
import { joinClasses } from "../ui/classes.ts";
import { rowHeight } from "./rows.ts";
import type { Grip, Placement } from "./use-clip-drag.ts";
import { Waveform } from "./waveform.tsx";

const icons: Readonly<Record<ClipKind, LucideIcon>> = {
  video: Video,
  audio: Music,
  image: Image,
  text: Type,
  scene: Box,
};

const keyTimes = ({ motion, effects }: Clip): ReadonlyArray<number> => {
  const values = [
    ...Object.values(motion),
    ...effects.flatMap(({ settings }) => Object.values(settings)),
  ];
  return [
    ...new Set(
      values.flatMap((value) => (isKeyed(value) ? value.keys.map(({ time }) => time) : []))
    ),
  ];
};

function Handle({
  side,
  onPull,
}: {
  side: "start" | "end";
  onPull: (event: PointerEvent<HTMLElement>) => void;
}) {
  return (
    <span
      data-handle={side}
      onPointerDown={(event) => {
        event.stopPropagation();
        onPull(event);
      }}
      className={joinClasses(
        "absolute inset-y-0 z-10 w-2 cursor-ew-resize touch-none bg-accent opacity-0 group-hover:opacity-60 group-aria-pressed:opacity-100",
        side === "start" ? "left-0" : "right-0"
      )}
    />
  );
}

export function TimelineClip({
  clip,
  placement,
  top,
  zoom,
  isSelected,
  isMissing,
  isDragging,
  thumbnail,
  song,
  onPull,
}: {
  clip: Clip;
  placement: Placement;
  top: number;
  zoom: number;
  isSelected: boolean;
  isMissing: boolean;
  isDragging: boolean;
  thumbnail: string | null;
  song: Song | undefined;
  onPull: (event: PointerEvent<HTMLElement>, grip: Grip) => void;
}) {
  const { kind, name, text, mediaStart, rate, hidden, effects } = clip;
  const Icon = icons[kind];
  const width = Math.max(4, placement.duration * zoom - 1);
  const trimmedBy = (placement.start - clip.start) * rate;
  const shownFrom = placement.duration === clip.duration ? mediaStart : mediaStart + trimmedBy;
  return (
    <div
      role="button"
      tabIndex={0}
      data-clip={clip.id}
      aria-pressed={isSelected}
      aria-label={name || text || kind}
      onPointerDown={(event) => onPull(event, "move")}
      style={{
        left: placement.start * zoom,
        top,
        width,
        height: rowHeight,
        backgroundImage: thumbnail && !isMissing ? `url("${thumbnail}")` : undefined,
      }}
      className={joinClasses(
        "group absolute touch-none overflow-hidden rounded-md border bg-floating bg-repeat-x select-none [background-size:auto_100%]",
        isSelected ? "border-accent ring-1 ring-accent" : "border-edge",
        isMissing && "border-dashed border-failed",
        isDragging && "z-10 opacity-80",
        hidden && "opacity-40"
      )}
    >
      {song && !isMissing ? (
        <Waveform
          song={song}
          mediaStart={shownFrom}
          duration={placement.duration}
          rate={rate}
          width={width}
        />
      ) : null}
      <span className="sticky left-0 inline-flex h-5 max-w-full items-center gap-1 rounded-br-md bg-background/80 px-1.5 text-xs">
        <Icon size={12} aria-hidden="true" className="shrink-0" />
        <span className={joinClasses("truncate", isMissing && "text-failed")}>
          {isMissing ? "File missing" : text || name || kind}
        </span>
        {effects.length > 0 ? (
          <Sparkles size={12} aria-label="Has effects" className="shrink-0 text-accent-ink" />
        ) : null}
      </span>
      {isSelected
        ? keyTimes(clip).map((time) => (
            <span
              key={time}
              style={{ left: time * zoom - 4 }}
              className="absolute bottom-1 size-2 rotate-45 bg-ink"
            />
          ))
        : null}
      <Handle side="start" onPull={(event) => onPull(event, "start")} />
      <Handle side="end" onPull={(event) => onPull(event, "end")} />
    </div>
  );
}
