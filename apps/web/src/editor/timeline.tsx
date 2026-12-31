import type { Clip, EditorState, ProjectSummary } from "@b0wer/contracts";
import { type DragEvent, type PointerEvent, type RefObject, useEffect, useRef } from "react";
import { followPointer } from "../app/follow-pointer.ts";
import { useProjectMedia } from "../app/shell.ts";
import { useStore } from "../app/store.ts";
import { addFiles, mediaDragType } from "../media/add-files.ts";
import { joinClasses } from "../ui/classes.ts";
import { type Row, rowAt, rowsFor, rowsHeight, rulerHeight, spotFor } from "./rows.ts";
import { Ruler } from "./ruler.tsx";
import { useSelected, useSession } from "./session.ts";
import { snapReach, snapTimes, snapTo } from "./snapping.ts";
import { TimelineClip } from "./timeline-clip.tsx";
import { useClipDrag } from "./use-clip-drag.ts";
import { useVisibleRange } from "./use-visible-range.ts";
import { useTimelineZoom } from "./zoom.ts";

function Playhead({ scroller }: { scroller: RefObject<HTMLDivElement | null> }) {
  const { time, zoom, isPlaying } = useSession();
  const now = useStore(time, (value) => value);
  const scale = useStore(zoom, (value) => value);
  const left = now * scale;
  useEffect(() => {
    const element = scroller.current;
    if (!element || !isPlaying.get()) {
      return;
    }
    const isOutside =
      left < element.scrollLeft || left > element.scrollLeft + element.clientWidth - 40;
    if (isOutside) {
      element.scrollLeft = left - 40;
    }
  }, [left, scroller, isPlaying]);
  return (
    <div
      data-playhead
      style={{ left }}
      className="pointer-events-none absolute inset-y-0 z-40 w-px bg-accent before:absolute before:top-1.5 before:-left-[5px] before:h-3.5 before:w-[11px] before:playhead-grip"
    />
  );
}

function Lane({ row: { top, height, isNew }, isTarget }: { row: Row; isTarget: boolean }) {
  return (
    <div
      style={{ top, height }}
      className={joinClasses(
        "pointer-events-none absolute inset-x-0 transition-colors",
        isNew ? "rounded-sm" : "bg-lane",
        isTarget && "bg-selected"
      )}
    />
  );
}

export function Timeline({
  editor: { composition, missingSources, songs },
  project,
}: {
  editor: EditorState;
  project: ProjectSummary;
}) {
  const session = useSession();
  const selected = useSelected();
  const media = useProjectMedia(project);
  const lane = useRef<HTMLDivElement>(null);
  const { scroller, zoom, space } = useTimelineZoom(session);
  const range = useVisibleRange(scroller, space);
  const { clips, duration } = composition;
  const rows = rowsFor(clips);
  const itemOf = ({ src }: Clip) => media.find((item) => item.src === src);
  const { drag, pull } = useClipDrag(session, {
    composition,
    songs,
    rows,
    sourceLengthOf: (clip) =>
      clip.kind === "video" || clip.kind === "audio"
        ? (itemOf(clip)?.duration ?? Infinity)
        : Infinity,
  });
  const targetTracks = Object.values(drag?.placements ?? {}).map(({ track }) => track);
  const width = Math.max(space, (duration + 5) * zoom);
  const timeAt = (x: number) =>
    Math.max(0, (x - (lane.current?.getBoundingClientRect().left ?? 0)) / zoom);

  const scrub = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) {
      return;
    }
    session.selected.set(() => []);
    session.seek(timeAt(event.clientX));
    followPointer(
      event,
      ({ clientX }) => session.seek(timeAt(clientX)),
      () => undefined
    );
  };
  const isMediaDrag = ({ dataTransfer }: DragEvent) =>
    dataTransfer.types.includes(mediaDragType) || dataTransfer.types.includes("Files");
  const dropMedia = async (event: DragEvent) => {
    if (!isMediaDrag(event)) {
      return;
    }
    event.preventDefault();
    const { dataTransfer, clientX, clientY } = event;
    const dropped = timeAt(clientX);
    const start = dropped + snapTo([dropped], snapTimes(clips, songs, []), snapReach / zoom).offset;
    const track = rowAt(rows, clientY - (lane.current?.getBoundingClientRect().top ?? 0))?.track;
    const dragged = dataTransfer.getData(mediaDragType);
    const mediaIds = dragged
      ? [dragged]
      : await addFiles(session.projectId, [...dataTransfer.files]);
    await session.edit(
      ...mediaIds.map((mediaId) => ({
        _tag: "AddMedia" as const,
        mediaId,
        start,
        ...(track === undefined ? {} : { track }),
      }))
    );
  };

  return (
    <div
      ref={scroller}
      onDragOver={(event) => (isMediaDrag(event) ? event.preventDefault() : undefined)}
      onDrop={dropMedia}
      className="relative min-h-0 flex-1 overflow-auto"
    >
      <div
        style={{ width, minHeight: rulerHeight + rowsHeight(rows) }}
        onPointerDown={scrub}
        className="relative h-full touch-none border-l-(length:--timeline-gap) border-transparent"
      >
        <div
          style={{ height: rulerHeight }}
          className="sticky top-0 z-30 -ml-(--timeline-gap) bg-body pl-(--timeline-gap)"
        >
          <Ruler width={width} zoom={zoom} />
        </div>
        <div ref={lane} className="absolute inset-x-0" style={{ top: rulerHeight }}>
          {rows.map((row) => (
            <Lane key={row.track} row={row} isTarget={targetTracks.includes(row.track)} />
          ))}
          {clips.map((clip) => {
            const placement = drag?.placements[clip.id] ?? clip;
            return (
              <TimelineClip
                key={clip.id}
                clip={clip}
                placement={placement}
                spot={spotFor(rows, clip.kind, placement.track)}
                zoom={zoom}
                range={range}
                isSelected={selected.includes(clip.id)}
                isMissing={clip.src !== null && missingSources.includes(clip.src)}
                isDragging={drag?.placements[clip.id] !== undefined}
                item={itemOf(clip)}
                song={clip.kind === "audio" ? songs.find(({ src }) => src === clip.src) : undefined}
                onPull={(event, grip) => {
                  event.stopPropagation();
                  if (lane.current) {
                    pull(event, clip, grip, lane.current);
                  }
                }}
              />
            );
          })}
        </div>
        {drag?.snappedAt != null ? (
          <div
            style={{ left: drag.snappedAt * zoom }}
            className="pointer-events-none absolute inset-y-0 z-20 w-px bg-ink"
          />
        ) : null}
        <Playhead scroller={scroller} />
      </div>
    </div>
  );
}
