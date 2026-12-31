import { isKeyed } from "@b0wer/composition/params";
import type { Clip, ClipKind, MediaItem, Song } from "@b0wer/contracts";
import { type LucideIcon, Shapes, Music, Sparkles, Type } from "lucide-react";
import type { PointerEvent } from "react";
import { joinClasses } from "../ui/classes.ts";
import { Filmstrip, type PixelRange } from "./filmstrip.tsx";
import type { Row } from "./rows.ts";
import type { Grip, Placement } from "./use-clip-drag.ts";
import { Waveform } from "./waveform.tsx";

const pictureLook = { icon: null, clip: "bg-floating", label: "bg-stage/65 text-on-art" };

const looks: Readonly<Record<ClipKind, { icon: LucideIcon | null; clip: string; label: string }>> =
  {
    video: pictureLook,
    image: pictureLook,
    audio: { icon: Music, clip: "bg-sound text-sound-ink", label: "bg-sound/80" },
    text: { icon: Type, clip: "bg-words text-words-ink", label: "" },
    scene: { icon: Shapes, clip: "bg-scene text-scene-ink", label: "" },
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

const narrowestLabel = 44;

const visiblePart = (range: PixelRange, left: number, width: number): PixelRange => ({
  from: Math.max(0, range.from - left),
  to: Math.min(width, range.to - left),
});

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
        "absolute inset-y-0 z-10 grid w-2 cursor-ew-resize touch-none place-items-center bg-accent opacity-0 transition-opacity group-hover:opacity-70 group-aria-pressed:opacity-100",
        "before:h-3 before:w-0.5 before:rounded-full before:bg-on-accent/70",
        side === "start" ? "left-0" : "right-0"
      )}
    />
  );
}

function ClipLabel({ clip, isMissing }: { clip: Clip; isMissing: boolean }) {
  const { kind, text, name, effects } = clip;
  const { icon: Icon, label } = looks[kind];
  return (
    <span
      className={joinClasses(
        "sticky left-1 m-1 inline-flex h-5 max-w-[calc(100%-0.5rem)] items-center gap-1 rounded-sm px-1.5 text-xs group-aria-pressed:left-2.5 group-aria-pressed:ml-2.5",
        label
      )}
    >
      {Icon ? <Icon size={12} aria-hidden="true" className="shrink-0" /> : null}
      <span className={joinClasses("truncate", isMissing && "text-failed")}>
        {isMissing ? "File missing" : text || name || kind}
      </span>
      {effects.length > 0 ? (
        <Sparkles size={12} aria-label="Has effects" className="shrink-0" />
      ) : null}
    </span>
  );
}

function ClipPicture({
  clip,
  item: { id, kind, duration },
  mediaStart,
  zoom,
  height,
  range,
}: {
  clip: Clip;
  item: MediaItem;
  mediaStart: number;
  zoom: number;
  height: number;
  range: PixelRange;
}) {
  return (
    <span
      style={{ backgroundImage: `url("/api/media/${id}/thumbnail")` }}
      className="absolute inset-0 bg-repeat-x [background-size:auto_100%]"
    >
      {kind === "video" && duration ? (
        <Filmstrip
          mediaId={id}
          sourceLength={duration}
          mediaStart={mediaStart}
          rate={clip.rate}
          zoom={zoom}
          height={height}
          range={range}
        />
      ) : null}
    </span>
  );
}

export function TimelineClip({
  clip,
  placement,
  spot: { top, height },
  zoom,
  range,
  isSelected,
  isMissing,
  isReplacing,
  isDragging,
  item,
  song,
  onPull,
}: {
  clip: Clip;
  placement: Placement;
  spot: Pick<Row, "top" | "height">;
  zoom: number;
  range: PixelRange;
  isSelected: boolean;
  isMissing: boolean;
  isReplacing: boolean;
  isDragging: boolean;
  item: MediaItem | undefined;
  song: Song | undefined;
  onPull: (event: PointerEvent<HTMLElement>, grip: Grip) => void;
}) {
  const { kind, name, text, mediaStart, rate, hidden } = clip;
  const left = placement.start * zoom;
  const width = Math.max(4, placement.duration * zoom - 1);
  const trimmedBy = (placement.start - clip.start) * rate;
  const shownFrom = placement.duration === clip.duration ? mediaStart : mediaStart + trimmedBy;
  const hasPicture = item && item.kind !== "audio" && !item.missing && !isMissing;
  return (
    <div
      role="button"
      tabIndex={0}
      data-clip={clip.id}
      aria-pressed={isSelected}
      aria-label={name || text || kind}
      onPointerDown={(event) => onPull(event, "move")}
      style={{ left, top, width, height }}
      className={joinClasses(
        "group absolute touch-none overflow-clip rounded-lg outline-accent select-none aria-pressed:outline-2 aria-pressed:-outline-offset-2",
        looks[kind].clip,
        isMissing && "border border-dashed border-failed",
        isDragging && "z-10 opacity-80 shadow-lg",
        hidden && "opacity-40"
      )}
    >
      {hasPicture ? (
        <ClipPicture
          clip={clip}
          item={item}
          mediaStart={shownFrom}
          zoom={zoom}
          height={height}
          range={visiblePart(range, left, width)}
        />
      ) : null}
      {song && !isMissing ? (
        <Waveform
          song={song}
          mediaStart={shownFrom}
          duration={placement.duration}
          rate={rate}
          width={width}
        />
      ) : null}
      {width > narrowestLabel ? <ClipLabel clip={clip} isMissing={isMissing} /> : null}
      {isSelected
        ? keyTimes(clip).map((time) => (
            <span
              key={time}
              style={{ left: time * zoom - 4 }}
              className="absolute bottom-1 size-2 rotate-45 bg-knob outline outline-stage/60"
            />
          ))
        : null}
      {isReplacing ? (
        <span className="pointer-events-none absolute inset-0 z-20 grid place-items-center rounded-lg border-2 border-dashed border-accent bg-body/85 text-xs font-medium text-ink">
          Replace
        </span>
      ) : null}
      <Handle side="start" onPull={(event) => onPull(event, "start")} />
      <Handle side="end" onPull={(event) => onPull(event, "end")} />
    </div>
  );
}
