import type { Clip, Composition, Edit, Song } from "@b0wer/contracts";
import { type PointerEvent as ReactPointerEvent, useState } from "react";
import { followPointer } from "../app/follow-pointer.ts";
import { type Row, trackAt } from "./rows.ts";
import { type EditorSession } from "./session.ts";
import { snapReach, snapTimes, snapTo } from "./snapping.ts";

export type Placement = Pick<Clip, "start" | "duration" | "track">;
export type Grip = "move" | "start" | "end";

export interface ClipDrag {
  readonly placements: Readonly<Record<string, Placement>>;
  readonly snappedAt: number | null;
}

const startDistance = 3;
const shortest = 0.05;

const nextSelection = (
  selected: ReadonlyArray<string>,
  id: string,
  isAdding: boolean
): ReadonlyArray<string> => {
  if (!isAdding) {
    return selected.includes(id) ? selected : [id];
  }
  return selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id];
};

const trimmed = (clip: Clip, grip: Grip, offset: number, sourceLength: number): Placement => {
  const { start, duration, track, mediaStart, rate } = clip;
  const end = start + duration;
  if (grip === "start") {
    const earliest = Math.max(0, Number.isFinite(sourceLength) ? start - mediaStart / rate : 0);
    const next = Math.min(end - shortest, Math.max(earliest, start + offset));
    return { start: next, duration: end - next, track };
  }
  const latest = start + (sourceLength - mediaStart) / rate;
  return {
    start,
    duration: Math.min(latest, Math.max(start + shortest, end + offset)) - start,
    track,
  };
};

const editFor = (id: string, grip: Grip, placement: Placement): Edit =>
  grip === "move"
    ? {
        _tag: "UpdateClip",
        id,
        change: { start: placement.start, track: placement.track },
      }
    : {
        _tag: "TrimClip",
        id,
        start: placement.start,
        end: placement.start + placement.duration,
      };

export const useClipDrag = (
  session: EditorSession,
  {
    composition: { clips },
    songs,
    rows,
    sourceLengthOf,
  }: {
    readonly composition: Composition;
    readonly songs: ReadonlyArray<Song>;
    readonly rows: ReadonlyArray<Row>;
    readonly sourceLengthOf: (clip: Clip) => number;
  }
) => {
  const [drag, setDrag] = useState<ClipDrag | null>(null);

  const pull = (
    down: ReactPointerEvent<HTMLElement>,
    clip: Clip,
    grip: Grip,
    lane: HTMLElement
  ) => {
    if (down.button !== 0) {
      return;
    }
    const isAdding = down.shiftKey || down.ctrlKey || down.metaKey;
    const wasSelected = session.selected.get().includes(clip.id);
    session.selected.set((selected) => nextSelection(selected, clip.id, isAdding));
    const zoom = session.zoom.get();
    const moving =
      grip === "move"
        ? clips.filter(({ id }) => id === clip.id || session.selected.get().includes(id))
        : [clip];
    const ids = moving.map(({ id }) => id);
    const targets = [...snapTimes(clips, songs, ids), session.time.get()];
    const edges = moving.flatMap(({ start, duration }) => {
      const ends = { move: [start, start + duration], start: [start], end: [start + duration] };
      return ends[grip];
    });
    const earliest = Math.min(...moving.map(({ start }) => start));

    const dragTo = (x: number, y: number, isFree: boolean): ClipDrag => {
      const wantedOffset = (x - down.clientX) / zoom;
      const offset = grip === "move" ? Math.max(-earliest, wantedOffset) : wantedOffset;
      const snap = isFree
        ? { offset: 0, at: null }
        : snapTo(
            edges.map((edge) => edge + offset),
            targets,
            snapReach / zoom
          );
      const total = offset + snap.offset;
      const top = lane.getBoundingClientRect().top;
      const place = (moved: Clip): Placement =>
        grip === "move"
          ? {
              start: moved.start + total,
              duration: moved.duration,
              track:
                moving.length === 1 ? trackAt(rows, moved.kind, y - top, moved.track) : moved.track,
            }
          : trimmed(moved, grip, total, sourceLengthOf(moved));
      return {
        placements: Object.fromEntries(moving.map((moved) => [moved.id, place(moved)])),
        snappedAt: snap.at,
      };
    };

    const latest: { drag: ClipDrag | null } = { drag: null };
    followPointer(
      down,
      (move) => {
        const distance = Math.hypot(move.clientX - down.clientX, move.clientY - down.clientY);
        if (latest.drag || distance > startDistance) {
          latest.drag = dragTo(move.clientX, move.clientY, move.altKey);
          setDrag(latest.drag);
        }
      },
      async (_, wasCancelled) => {
        const dropped = latest.drag;
        if (dropped && !wasCancelled) {
          await session.edit(
            ...Object.entries(dropped.placements).map(([id, placement]) =>
              editFor(id, grip, placement)
            )
          );
        }
        if (!dropped && !isAdding && wasSelected) {
          session.selected.set(() => [clip.id]);
        }
        setDrag(null);
      }
    );
  };

  return { drag, pull };
};
