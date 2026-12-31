import type { ContentShape } from "@b0wer/contracts";

const largestTerm = 16;
const tolerance = 0.005;

export const aspectLabel = ({ width, height }: Pick<ContentShape, "width" | "height">): string => {
  const aspect = width / height;
  const [match] = Array.from({ length: largestTerm }, (_, index) => index + 1)
    .map((down) => ({ across: Math.round(aspect * down), down }))
    .filter(({ across }) => across <= largestTerm)
    .filter(({ across, down }) => Math.abs(across / down / aspect - 1) <= tolerance);
  return match ? `${match.across}:${match.down}` : `${aspect.toFixed(2)}:1`;
};

export const lengthLabel = (duration: number): string => {
  const seconds = Math.round(duration);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
