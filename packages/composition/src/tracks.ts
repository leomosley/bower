import type { Clip, ClipKind } from "@b0wer/contracts";

export const firstAudioTrack = 100;

type Placement = Pick<Clip, "id" | "kind" | "start" | "duration" | "track">;

export const lowestTrack = (kind: ClipKind): number => (kind === "audio" ? firstAudioTrack : 0);

export const isTrackAllowed = (kind: ClipKind, track: number): boolean =>
  kind === "audio" ? track >= firstAudioTrack : track >= 0 && track < firstAudioTrack;

const overlaps = (left: Placement, right: Placement): boolean =>
  left.start < right.start + right.duration - 0.0005 &&
  right.start < left.start + left.duration - 0.0005;

const isFree = (clips: ReadonlyArray<Placement>, clip: Placement): boolean =>
  clips.every(
    (other) => other.id === clip.id || other.track !== clip.track || !overlaps(other, clip)
  );

export const freeTrack = (clips: ReadonlyArray<Placement>, clip: Placement): number => {
  const track = isTrackAllowed(clip.kind, clip.track) ? clip.track : lowestTrack(clip.kind);
  const candidate = { ...clip, track };
  return isFree(clips, candidate) ? track : freeTrack(clips, { ...clip, track: track + 1 });
};

export const tracksInOrder = (clips: ReadonlyArray<Placement>): ReadonlyArray<number> => {
  const used = [...new Set(clips.map(({ track }) => track))];
  const visual = used.filter((track) => track < firstAudioTrack);
  const audio = used.filter((track) => track >= firstAudioTrack);
  return [
    ...visual.toSorted((left, right) => right - left),
    ...audio.toSorted((left, right) => left - right),
  ];
};
