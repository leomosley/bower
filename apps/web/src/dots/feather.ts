import { clamp, type Dots, easeOut, mix, progress, putDot, type Scene } from "./dots.ts";

type Point = readonly [x: number, y: number];
type Curve = (amount: number) => Point;

interface Barb {
  readonly side: 1 | -1;
  readonly along: number;
  readonly length: number;
  readonly shine: number;
  readonly isBright: boolean;
}

interface Stroke {
  readonly curve: Curve;
  readonly steps: number;
  readonly width: (amount: number) => number;
  readonly density: (amount: number) => number;
  readonly shine: (amount: number) => number;
}

const growSeconds = 1.6;
const barbsPerSide = 34;
const strokeSteps = 2.5;

const bezier =
  (a: Point, b: Point, c: Point, d: Point): Curve =>
  (amount) => {
    const rest = 1 - amount;
    const weights = [rest ** 3, 3 * rest ** 2 * amount, 3 * rest * amount ** 2, amount ** 3];
    const along = (axis: 0 | 1) =>
      [a, b, c, d].reduce((sum, point, index) => sum + point[axis] * (weights[index] ?? 0), 0);
    return [along(0), along(1)];
  };

const spine = bezier([-0.86, 0.96], [-0.42, 0.42], [0.18, 0.1], [0.68, -0.92]);

const scatter = (seed: number): number => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

const splits = { 1: [11, 12], [-1]: [20, 21] } as const;

const barbs: ReadonlyArray<Barb> = ([1, -1] as const).flatMap((side) =>
  Array.from({ length: barbsPerSide }, (_, index) => {
    const along = index / (barbsPerSide - 1);
    const outline = Math.sin(Math.PI * clamp(0.1 + along * 0.87)) ** 0.62;
    const split = splits[side].some((place) => place === index) ? 0.5 : 1;
    const reach = side > 0 ? 0.62 : 0.5;
    const isBright = index % 4 === 0;
    return {
      side,
      along,
      length: reach * outline * split * mix(0.96, 1.04, scatter(index + side * 40)),
      shine: isBright ? 0.9 : 0.12 + 0.3 * scatter(index * 3 + side),
      isBright,
    };
  })
);

const drawStroke = (dots: Dots, { curve, steps, width, density, shine }: Stroke): void =>
  Array.from({ length: Math.ceil(steps) + 1 }, (_, step) => step / Math.ceil(steps)).forEach(
    (amount) => {
      const [x, y] = curve(amount);
      const radius = width(amount) / 2;
      const reach = Math.max(radius, 0.71);
      const size = Math.ceil(reach) * 2 + 1;
      Array.from({ length: size ** 2 }, (_, index) => {
        const column = Math.floor(x - reach) + (index % size);
        const row = Math.floor(y - reach) + Math.floor(index / size);
        if (Math.hypot(column + 0.5 - x, row + 0.5 - y) <= reach) {
          putDot(dots, column, row, density(amount), shine(amount));
        }
      });
    }
  );

const barbCurve = ({ side, along, length }: Barb, open: number, seconds: number): Curve => {
  const at = mix(0.2, 0.985, along);
  const root = spine(at);
  const ahead = spine(at + 0.01);
  const heading = Math.atan2(ahead[1] - root[1], ahead[0] - root[0]);
  const flutter = Math.sin(seconds * 1.6 + along * 5) * 0.04;
  const angle = heading + side * (mix(0.06, 0.72, open) + flutter);
  const towards = (turn: number, reach: number): Point => [
    root[0] + Math.cos(turn) * length * reach * open,
    root[1] + Math.sin(turn) * length * reach * open,
  ];
  const bend = towards(angle + side * 0.28, 0.55);
  return bezier(root, bend, bend, towards(angle, 1));
};

export const drawFeather: Scene = (dots, seconds) => {
  const grown = progress(seconds, 0, growSeconds);
  const radius = Math.min(dots.columns, dots.rows) / 2 - 3;
  const tilt = Math.sin(seconds * 0.9) * 0.05;
  const place =
    (curve: Curve): Curve =>
    (amount) => {
      const [x, y] = curve(amount);
      return [
        dots.columns / 2 + (x * Math.cos(tilt) - y * Math.sin(tilt)) * radius,
        dots.rows / 2 + (x * Math.sin(tilt) + y * Math.cos(tilt)) * radius,
      ];
    };
  barbs.forEach((barb) => {
    const open = easeOut(progress(grown, 0.2 + barb.along * 0.45, 0.5 + barb.along * 0.45));
    if (open === 0) {
      return;
    }
    const isFront = barb.side > 0;
    drawStroke(dots, {
      curve: place(barbCurve(barb, open, seconds)),
      steps: barb.length * radius * strokeSteps,
      width: () => radius * 0.052,
      density: (amount) => (isFront ? 0.95 : 0.66) * mix(1, barb.isBright ? 0.95 : 0.55, amount),
      shine: (amount) => barb.shine * mix(1, 0.4, amount) * (isFront ? 1 : 0.55),
    });
  });
  const drawn = easeOut(progress(grown, 0, 0.45));
  drawStroke(dots, {
    curve: place((amount) => spine(amount * drawn)),
    steps: radius * 2.6 * strokeSteps,
    width: (amount) => radius * mix(0.075, 0.03, amount * drawn),
    density: () => 1,
    shine: () => 1,
  });
};
