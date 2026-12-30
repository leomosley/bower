import { type Clip, peaksPerSecond, type Song } from "@b0wer/contracts";
import { memo, useEffect, useRef } from "react";

const widestCanvas = 4000;
const canvasHeight = 40;

const draw = (
  canvas: HTMLCanvasElement,
  { peaks }: Song,
  { mediaStart, duration, rate }: Pick<Clip, "mediaStart" | "duration" | "rate">
): void => {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  context.fillStyle = getComputedStyle(canvas).color;
  Array.from({ length: Math.ceil(width / 2) }, (_, column) => {
    const time = mediaStart + ((column * 2) / width) * duration * rate;
    const peak = peaks[Math.floor(time * peaksPerSecond)] ?? 0;
    const bar = Math.max(1, peak * height);
    context.fillRect(column * 2, (height - bar) / 2, 1, bar);
  });
};

export const Waveform = memo(function Waveform({
  song,
  mediaStart,
  duration,
  rate,
  width,
}: {
  song: Song;
  mediaStart: number;
  duration: number;
  rate: number;
  width: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawnWidth = Math.max(1, Math.min(widestCanvas, Math.round(width)));
  useEffect(() => {
    if (canvas.current) {
      draw(canvas.current, song, { mediaStart, duration, rate });
    }
  }, [song, mediaStart, duration, rate, drawnWidth]);
  return (
    <canvas
      ref={canvas}
      width={drawnWidth}
      height={canvasHeight}
      className="absolute inset-0 size-full text-accent-ink/70"
    />
  );
});
