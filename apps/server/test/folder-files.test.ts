import { expect, test } from "bun:test";
import { filesToRead } from "../src/media/folder-files.ts";

test("a file that could not be read is read again only after it changes and settles", () => {
  const failedVersions = new Map([["clip.mp4", 1000]]);
  const read = (changedAt: number, now: number) =>
    filesToRead([{ path: "clip.mp4", changedAt }], failedVersions, now).length;
  expect(read(1000, 60_000)).toBe(0);
  expect(read(59_000, 60_000)).toBe(0);
  expect(read(50_000, 60_000)).toBe(1);
});
