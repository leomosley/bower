export type Rgb = readonly [red: number, green: number, blue: number];

export interface Palette {
  readonly from: Rgb;
  readonly to: Rgb;
  readonly shine: Rgb;
}

export interface Dots {
  readonly columns: number;
  readonly rows: number;
  readonly density: Float32Array;
  readonly shine: Float32Array;
}

export type Scene = (dots: Dots, seconds: number) => void;

export const clamp = (value: number): number => Math.min(1, Math.max(0, value));
export const mix = (from: number, to: number, amount: number): number =>
  from + (to - from) * amount;
export const progress = (value: number, start: number, end: number): number =>
  clamp((value - start) / (end - start));
export const easeOut = (amount: number): number => 1 - (1 - amount) ** 3;
export const smooth = (amount: number): number => amount * amount * (3 - 2 * amount);

const bayerSize = 8;
const bayerRank = (x: number, y: number): number =>
  [4, 2, 1].reduce((rank, bit, level) => {
    const right = x & bit ? 1 : 0;
    const down = y & bit ? 1 : 0;
    return rank + ((right ^ down) * 2 + down) * 4 ** level;
  }, 0);
const thresholds = Array.from(
  { length: bayerSize ** 2 },
  (_, index) => (bayerRank(index % bayerSize, Math.floor(index / bayerSize)) + 0.5) / bayerSize ** 2
);

export const thresholdAt = (x: number, y: number): number =>
  thresholds[(y % bayerSize) * bayerSize + (x % bayerSize)] ?? 1;

export const createDots = (columns: number, rows: number): Dots => ({
  columns,
  rows,
  density: new Float32Array(columns * rows),
  shine: new Float32Array(columns * rows),
});

export const clearDots = ({ density, shine }: Dots): void => {
  density.fill(0);
  shine.fill(0);
};

export const putDot = (dots: Dots, x: number, y: number, density: number, shine: number): void => {
  const index = y * dots.columns + x;
  const isOutside = x < 0 || y < 0 || x >= dots.columns || y >= dots.rows;
  if (isOutside || density < (dots.density[index] ?? 0)) {
    return;
  }
  dots.density[index] = density;
  dots.shine[index] = shine;
};

export const paintDots = (
  { columns, density, shine }: Dots,
  { from, to, shine: bright }: Palette,
  { data }: ImageData
): void => {
  for (let index = 0; index < density.length; index += 1) {
    const x = index % columns;
    const strength = density[index] ?? 0;
    const pixel = index * 4;
    if (strength <= 0 || strength <= thresholdAt(x, (index - x) / columns)) {
      data[pixel + 3] = 0;
      continue;
    }
    const across = x / columns;
    const light = clamp(shine[index] ?? 0);
    data[pixel] = mix(mix(from[0], to[0], across), bright[0], light);
    data[pixel + 1] = mix(mix(from[1], to[1], across), bright[1], light);
    data[pixel + 2] = mix(mix(from[2], to[2], across), bright[2], light);
    data[pixel + 3] = 255;
  }
};
