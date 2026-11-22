import { afterEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { homeRelativePath, listDirectories } from "~/lib/directory";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    await rm(root, { recursive: true, force: true });
  }
});

test("suggests real folders matching the path, not files", async () => {
  const root = await mkdtemp(join(tmpdir(), "bower-directory-"));
  roots.push(root);
  await mkdir(join(root, "alpha"));
  await mkdir(join(root, "alpine"));
  await mkdir(join(root, "bravo"));
  await writeFile(join(root, "also-a-file"), "file");
  const result = await Effect.runPromise(listDirectories(join(root, "al")));
  expect(result.directories).toEqual([
    homeRelativePath(join(root, "alpha"), true),
    homeRelativePath(join(root, "alpine"), true),
  ]);
  expect(result.error).toBeNull();
});

test("lists children when the input ends with a slash", async () => {
  const root = await mkdtemp(join(tmpdir(), "bower-directory-"));
  roots.push(root);
  await mkdir(join(root, "parent"));
  await mkdir(join(root, "parent", "child"));
  const result = await Effect.runPromise(listDirectories(`${join(root, "parent")}/`));
  expect(result.directories).toEqual([homeRelativePath(join(root, "parent", "child"), true)]);
});

test("does not invent or create missing directories while typing", async () => {
  const root = await mkdtemp(join(tmpdir(), "bower-directory-"));
  roots.push(root);
  const missing = join(root, "missing", "child");
  expect((await Effect.runPromise(listDirectories(`${missing}/`))).directories).toEqual([]);
  expect(await Bun.file(missing).exists()).toBe(false);
});

test("formats the server home as a locked home-relative prefix", () => {
  expect(homeRelativePath(homedir(), true)).toBe("~/");
  expect(homeRelativePath(join(homedir(), "bower"))).toBe("~/bower");
});

test("rejects relative and invalid directory queries", async () => {
  for (const query of ["relative/path", "", "/invalid\0path"]) {
    expect((await Effect.runPromise(Effect.flip(listDirectories(query)))).status).toBe(400);
  }
});
