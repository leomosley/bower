import { expect, test } from "bun:test";
import { aspectLabel, lengthLabel } from "../src/sidebar/content-labels.ts";

test("a picture size reads as its nearest common shape", () => {
  const labels = [
    { width: 1080, height: 1920 },
    { width: 1080, height: 1350 },
    { width: 1080, height: 1080 },
    { width: 1920, height: 1080 },
    { width: 1082, height: 1920 },
    { width: 2560, height: 1080 },
  ].map(aspectLabel);
  expect(labels).toEqual(["9:16", "4:5", "1:1", "16:9", "9:16", "2.37:1"]);
});

test("a length rounds to whole seconds and carries into minutes", () => {
  expect([0, 32.4, 59.6, 125].map(lengthLabel)).toEqual(["0:00", "0:32", "1:00", "2:05"]);
});
