import { useEffect, useRef } from "react";
import { joinClasses } from "../ui/classes.ts";
import { clearDots, createDots, type Palette, paintDots, type Rgb, type Scene } from "./dots.ts";

const dotSize = 4;
const settledSeconds = 60;

const colourOf = (style: CSSStyleDeclaration, name: string): Rgb => {
  const [red = 0, green = 0, blue = 0] = (style.getPropertyValue(name).match(/[\d.]+/g) ?? []).map(
    Number
  );
  return [red, green, blue];
};

const paletteOf = (canvas: HTMLCanvasElement): Palette => {
  const style = getComputedStyle(canvas);
  return {
    from: colourOf(style, "--dots-from"),
    to: colourOf(style, "--dots-to"),
    shine: colourOf(style, "--dots-shine"),
  };
};

const createPainter = (canvas: HTMLCanvasElement, scene: Scene) => {
  const columns = Math.max(1, Math.ceil(canvas.clientWidth / dotSize));
  const rows = Math.max(1, Math.ceil(canvas.clientHeight / dotSize));
  const dots = createDots(columns, rows);
  const image = new ImageData(columns, rows);
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d");
  return (seconds: number): void => {
    clearDots(dots);
    scene(dots, seconds);
    paintDots(dots, paletteOf(canvas), image);
    context?.putImageData(image, 0, 0);
  };
};

const play = (canvas: HTMLCanvasElement, scene: Scene, framesPerSecond: number): (() => void) => {
  const stillness = matchMedia("(prefers-reduced-motion: reduce)");
  const startedAt = performance.now();
  let paint = createPainter(canvas, scene);
  let paintedAt = 0;
  let frame = 0;
  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    if (now - paintedAt < 1000 / framesPerSecond - 2) {
      return;
    }
    paintedAt = now;
    paint(stillness.matches ? settledSeconds : Math.max(0, now - startedAt) / 1000);
  };
  const resized = new ResizeObserver(() => {
    paint = createPainter(canvas, scene);
    paintedAt = 0;
  });
  resized.observe(canvas);
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
  };
};

export function DotCanvas({
  scene,
  framesPerSecond = 30,
  className,
}: {
  scene: Scene;
  framesPerSecond?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(
    () => (canvas.current ? play(canvas.current, scene, framesPerSecond) : undefined),
    [scene, framesPerSecond]
  );
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={joinClasses("[image-rendering:pixelated]", className)}
    />
  );
}
