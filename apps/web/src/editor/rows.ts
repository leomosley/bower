import { firstAudioTrack, isTrackAllowed, tracksInOrder } from "@b0wer/composition/tracks";
import type { Clip, ClipKind } from "@b0wer/contracts";

export interface Row {
  readonly track: number;
  readonly top: number;
  readonly height: number;
  readonly isNew: boolean;
}

export const rowGap = 3;
export const rulerHeight = 24;
const newRowHeight = 12;

export const clipHeights: Readonly<Record<ClipKind, number>> = {
  video: 46,
  image: 46,
  scene: 30,
  text: 28,
  audio: 38,
};

const stacked = (rows: ReadonlyArray<Omit<Row, "top">>): ReadonlyArray<Row> =>
  rows.reduce<ReadonlyArray<Row>>((above, row) => {
    const last = above.at(-1);
    return [...above, { ...row, top: last ? last.top + last.height + rowGap : 0 }];
  }, []);

export const rowsFor = (clips: ReadonlyArray<Clip>): ReadonlyArray<Row> => {
  const tracks = tracksInOrder(clips);
  const visual = tracks.filter((track) => track < firstAudioTrack);
  const audio = tracks.filter((track) => track >= firstAudioTrack);
  const usedRow = (track: number) => ({
    track,
    height: Math.max(
      ...clips.filter((clip) => clip.track === track).map(({ kind }) => clipHeights[kind])
    ),
    isNew: false,
  });
  const newRow = (track: number) => ({ track, height: newRowHeight, isNew: true });
  return stacked([
    newRow(Math.max(-1, ...visual) + 1),
    ...visual.map(usedRow),
    ...audio.map(usedRow),
    newRow(Math.max(firstAudioTrack - 1, ...audio) + 1),
  ]);
};

export const rowsHeight = (rows: ReadonlyArray<Row>): number => {
  const last = rows.at(-1);
  return last ? last.top + last.height : 0;
};

export const rowAt = (rows: ReadonlyArray<Row>, y: number): Row | undefined =>
  rows.find(({ top, height }) => y < top + height + rowGap);

export const trackAt = (
  rows: ReadonlyArray<Row>,
  kind: ClipKind,
  y: number,
  fallback: number
): number => {
  const track = rowAt(rows, y)?.track;
  return track !== undefined && isTrackAllowed(kind, track) ? track : fallback;
};

export const spotFor = (
  rows: ReadonlyArray<Row>,
  kind: ClipKind,
  track: number
): Pick<Row, "top" | "height"> => {
  const row = rows.find((candidate) => candidate.track === track);
  return row && !row.isNew ? row : { top: row?.top ?? 0, height: clipHeights[kind] };
};
