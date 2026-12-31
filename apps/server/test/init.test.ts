import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { choosePrefix, otherProgram } from "../src/cli/init/install-command.ts";
import { ffmpegInstall } from "../src/cli/init/tools.ts";

test("FFmpeg comes from the package manager this computer has", () => {
  expect(ffmpegInstall("linux", (program) => program === "dnf")).toContain("ffmpeg-free");
  expect(ffmpegInstall("darwin", (program) => program === "brew")).toEqual([
    "brew",
    "install",
    "ffmpeg",
  ]);
  expect(ffmpegInstall("darwin", () => false)).toBeNull();
});

test("only another program called bower counts as taken", () => {
  const root = mkdtempSync(join(tmpdir(), "bower-init-"));
  const make = (path: string) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), "");
  };
  make("lib/node_modules/b0wer/bin/b0wer.js");
  make("npx/node_modules/.bin/bower");
  make("old/bower");
  mkdirSync(join(root, "bin"));
  symlinkSync(join(root, "lib/node_modules/b0wer/bin/b0wer.js"), join(root, "bin/bower"));
  const ours = [join(root, "bin"), join(root, "npx/node_modules/.bin")];
  expect(otherProgram("bower", ours)).toBeNull();
  expect(otherProgram("bower", [...ours, join(root, "old")])).toBe(join(root, "old/bower"));
  rmSync(root, { recursive: true });
});

test("a global folder that needs sudo is not used", () => {
  expect(choosePrefix("/opt/node", () => true)).toBe("/opt/node");
  expect(choosePrefix("/opt/node", (folder) => !folder.endsWith("node_modules"))).toEndWith(
    ".local"
  );
});
