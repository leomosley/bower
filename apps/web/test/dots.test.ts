import { expect, test } from "bun:test";
import { createDots, paintDots, putDot, thresholdAt } from "../src/dots/dots.ts";

test("every dot in a dither tile switches on at its own level", () => {
  const levels = Array.from({ length: 64 }, (_, index) =>
    thresholdAt(index % 8, Math.floor(index / 8))
  );
  expect(levels.toSorted((a, b) => a - b)).toEqual(
    Array.from({ length: 64 }, (_, index) => (index + 0.5) / 64)
  );
});

test("a half dense area paints half of its dots", () => {
  const dots = createDots(8, 8);
  Array.from({ length: 64 }, (_, index) => putDot(dots, index % 8, Math.floor(index / 8), 0.5, 0));
  const data = new Uint8ClampedArray(64 * 4);
  const blue = [0, 0, 255] as const;
  paintDots(dots, { from: blue, to: blue, shine: blue }, { data } as ImageData);
  expect(data.filter((value, index) => index % 4 === 3 && value === 255)).toHaveLength(32);
});
