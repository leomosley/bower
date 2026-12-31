import { expect, test } from "bun:test";
import { Effect } from "effect";
import { parseRequest } from "../src/cli/arguments.ts";
import type { OperationName } from "../src/operations/definitions.ts";

const parse = (name: OperationName, ...given: ReadonlyArray<string>) =>
  Effect.runPromise(parseRequest(name, given, { folder: "/work", readInput: () => "[]" }));

test("positions, flags and lists become the input of an operation", async () => {
  expect(await parse("create_project", "2027", "--group", "daily", "--from", "base")).toEqual({
    project: "/work",
    input: { name: "2027", group: "daily", from: "base" },
  });
  expect((await parse("look", "1", "2.5")).input).toEqual({ times: [1, 2.5] });
  expect((await parse("export_video", "--frame-rate", "30")).input).toEqual({ frameRate: 30 });
  expect((await parse("change_edit", "-")).input).toEqual({ edits: [] });
  expect((await parse("end_work", "--failed", "--project", "base")).project).toBe("base");
});

test("files are found from the current folder", async () => {
  expect((await parse("add_media", "a.mp3", "/b.mp3")).input).toEqual({
    paths: ["/work/a.mp3", "/b.mp3"],
  });
});

test("mistakes are explained", async () => {
  await expect(parse("replace_media", "audio-1")).rejects.toThrow("file is missing");
  await expect(parse("undo", "twice")).rejects.toThrow("twice was not expected");
  await expect(parse("change_edit", "nope")).rejects.toThrow("edits needs to be valid JSON");
  await expect(parse("undo", "--wrong")).rejects.toThrow("--wrong");
});
