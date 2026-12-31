import { expect, test } from "bun:test";
import { snapTo } from "../src/editor/snapping.ts";

test("the edge nearest to a target snaps to it", () => {
  const snap = snapTo([1.04, 3.2], [1, 3], 0.1);
  expect(snap.at).toBe(1);
  expect(snap.offset).toBeCloseTo(-0.04);
});

test("nothing snaps when every target is out of reach", () => {
  expect(snapTo([1.5], [1, 3], 0.1)).toEqual({ offset: 0, at: null });
});
