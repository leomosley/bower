import type { Clip, Song } from "@b0wer/contracts";

export interface Snap {
  readonly offset: number;
  readonly at: number | null;
}

export const snapReach = 8;

const beatTimes = (
  { src, start, duration, mediaStart, rate }: Clip,
  songs: ReadonlyArray<Song>
): ReadonlyArray<number> => {
  const beats = songs.find((song) => song.src === src)?.beats ?? [];
  return beats
    .map((beat) => start + (beat - mediaStart) / rate)
    .filter((time) => time >= start && time <= start + duration);
};

export const snapTimes = (
  clips: ReadonlyArray<Clip>,
  songs: ReadonlyArray<Song>,
  moving: ReadonlyArray<string>
): ReadonlyArray<number> => [
  0,
  ...clips
    .filter(({ id }) => !moving.includes(id))
    .flatMap((clip) => [
      clip.start,
      clip.start + clip.duration,
      ...(clip.kind === "audio" ? beatTimes(clip, songs) : []),
    ]),
];

export const snapTo = (
  edges: ReadonlyArray<number>,
  targets: ReadonlyArray<number>,
  reach: number
): Snap => {
  const nearest = edges
    .flatMap((edge) => targets.map((at) => ({ offset: at - edge, at })))
    .reduce<Snap>(
      (best, candidate) => (Math.abs(candidate.offset) < Math.abs(best.offset) ? candidate : best),
      { offset: reach, at: null }
    );
  return nearest.at === null ? { offset: 0, at: null } : nearest;
};
