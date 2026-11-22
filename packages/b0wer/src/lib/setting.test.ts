import { expect, test } from "bun:test";
import { homedir } from "node:os";
import { join } from "node:path";
import { resolveMediaLocation } from "~/lib/setting";

test("expands the user's media default on the server", () => {
  expect(resolveMediaLocation("~/bower")).toBe(join(homedir(), "bower"));
  expect(resolveMediaLocation("~")).toBe(homedir());
});

test("rejects relative paths and normalizes absolute paths", () => {
  expect(resolveMediaLocation("relative/media")).toBeNull();
  expect(resolveMediaLocation("  /media/../media/library  ")).toBe("/media/library");
});
