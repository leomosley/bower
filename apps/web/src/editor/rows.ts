import { firstAudioTrack, isTrackAllowed, tracksInOrder } from "@b0wer/composition/tracks";
import type { Clip, ClipKind } from "@b0wer/contracts";

export const rowHeight = 48;
export const rowGap = 4;
export const rulerHeight = 28;

export const rowsFor = (clips: ReadonlyArray<Clip>): ReadonlyArray<number> => {
  const tracks = tracksInOrder(clips);
  const visual = tracks.filter((track) => track < firstAudioTrack);
  const audio = tracks.filter((track) => track >= firstAudioTrack);
  return [
    Math.max(-1, ...visual) + 1,
    ...visual,
    ...audio,
    Math.max(firstAudioTrack - 1, ...audio) + 1,
  ];
};

export const rowTop = (rows: ReadonlyArray<number>, track: number): number =>
  Math.max(0, rows.indexOf(track)) * (rowHeight + rowGap);

export const trackAt = (
  rows: ReadonlyArray<number>,
  kind: ClipKind,
  y: number,
  fallback: number
): number => {
  const track = rows[Math.floor(y / (rowHeight + rowGap))];
  return track !== undefined && isTrackAllowed(kind, track) ? track : fallback;
};
