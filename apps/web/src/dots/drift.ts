import { clamp, progress, putDot, type Scene, smooth } from "./dots.ts";

const fadeSeconds = 1.8;

export const drawDrift: Scene = (dots, seconds) => {
  const { columns, rows } = dots;
  const strength = smooth(progress(seconds, 0, fadeSeconds));
  for (let y = 0; y < rows; y += 1) {
    const v = y / rows;
    const bend = Math.sin(v * 4 - seconds * 0.2) * 1.4 + seconds * 0.35;
    const lift = v * 6 + seconds * 0.28;
    const fromMiddle = ((v - 0.5) * 1.25) ** 2;
    for (let x = 0; x < columns; x += 1) {
      const u = x / columns;
      const edge = smooth(clamp(Math.sqrt(((u - 0.5) * 1.5) ** 2 + fromMiddle) * 1.5 - 0.5));
      if (edge > 0) {
        const wave = Math.sin(u * 5 + bend) + Math.sin(lift - u * 3);
        putDot(dots, x, y, (0.02 + wave * 0.09 + edge * 0.16) * edge * strength, 0);
      }
    }
  }
};
