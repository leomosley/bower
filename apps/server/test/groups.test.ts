import { afterAll, expect, test } from "bun:test";
import { Effect } from "effect";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { groupOf, resolveGroup } from "../src/projects/groups.ts";

const folder = mkdtempSync(join(tmpdir(), "bower-groups-"));
mkdirSync(join(folder, "Daily"));
mkdirSync(join(folder, "one-off"));
writeFileSync(join(folder, "one-off", "index.html"), "");
afterAll(() => rmSync(folder, { recursive: true }));

const resolve = (name: string) => Effect.runPromise(resolveGroup(folder, name));

test("only a folder directly inside the projects folder is a group", () => {
  expect(groupOf("/bower/projects", "/bower/projects/daily/monday")).toBe("daily");
  expect(groupOf("/bower/projects", "/bower/projects/monday")).toBeNull();
  expect(groupOf("/bower/projects", "/elsewhere/daily/monday")).toBeNull();
});

test("a group reuses its folder and never leaves the projects folder", async () => {
  expect(await resolve(" daily ")).toBe("Daily");
  expect(await resolve("weekly")).toBe("weekly");
  await expect(resolve("../weekly")).rejects.toThrow("can't be used as a group name");
  await expect(resolve("..")).rejects.toThrow("can't be used as a group name");
  await expect(resolve("one-off")).rejects.toThrow("is a project, not a group");
});
