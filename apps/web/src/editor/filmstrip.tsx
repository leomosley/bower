import { type Clip, stripFrames } from "@b0wer/contracts";
import { memo } from "react";

export interface PixelRange {
  readonly from: number;
  readonly to: number;
}

export const Filmstrip = memo(function Filmstrip({
  mediaId,
  sourceLength,
  mediaStart,
  rate,
  zoom,
  height,
  range: { from, to },
}: Pick<Clip, "mediaStart" | "rate"> & {
  mediaId: string;
  sourceLength: number;
  zoom: number;
  height: number;
  range: PixelRange;
}) {
  const first = Math.floor(from / height);
  const count = Math.max(0, Math.ceil(to / height) - first);
  const frameAt = (index: number): number => {
    const time = mediaStart + (((index + 0.5) * height) / zoom) * rate;
    const frame = Math.floor((time / sourceLength) * stripFrames);
    return Math.min(stripFrames - 1, Math.max(0, frame));
  };
  return Array.from({ length: count }, (_, offset) => first + offset).map((index) => (
    <span
      key={index}
      style={{
        left: index * height,
        width: height,
        backgroundImage: `url("/api/media/${mediaId}/strip")`,
        backgroundSize: `${stripFrames * height}px ${height}px`,
        backgroundPositionX: -frameAt(index) * height,
      }}
      className="absolute inset-y-0"
    />
  ));
});
