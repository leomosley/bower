import { expect, test } from "bun:test";
import type { Clip } from "@b0wer/contracts";
import { rowsFor, spotFor, trackAt } from "../src/editor/rows.ts";

const clip = (kind: Clip["kind"], track: number): Clip => ({
  id: `${kind}-${track}`,
  kind,
  name: "",
  start: 0,
  duration: 1,
  track,
  mediaStart: 0,
  rate: 1,
  volume: 1,
  fadeIn: 0,
  fadeOut: 0,
  muted: false,
  hidden: false,
  box: { x: 0, y: 0, width: 1, height: 1 },
  fit: "cover",
  motion: {},
  effects: [],
  src: null,
  text: null,
  textStyle: null,
});

const rows = rowsFor([clip("video", 0), clip("text", 1), clip("audio", 100)]);

test("rows stack without overlapping, with a new row at each end", () => {
  expect(rows.map(({ track }) => track)).toEqual([2, 1, 0, 100, 101]);
  expect(rows.map(({ isNew }) => isNew)).toEqual([true, false, false, false, true]);
  rows.slice(1).forEach((row, index) => {
    const above = rows[index];
    expect(row.top).toBeGreaterThan((above?.top ?? 0) + (above?.height ?? 0));
  });
});

test("a clip only lands on a row for its kind", () => {
  const middleOf = (track: number) => {
    const { top, height } = spotFor(rows, "video", track);
    return top + height / 2;
  };
  expect(trackAt(rows, "video", middleOf(1), 0)).toBe(1);
  expect(trackAt(rows, "video", -20, 0)).toBe(2);
  expect(trackAt(rows, "video", middleOf(100), 0)).toBe(0);
});
