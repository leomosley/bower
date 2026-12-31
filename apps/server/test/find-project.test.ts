import { expect, test } from "bun:test";
import { Effect } from "effect";
import { findProject } from "../src/projects/find-project.ts";

const projects = [
  { id: "1", name: "Base", group: "daily", path: "/p/daily/Base" },
  { id: "2", name: "Base", group: "weekly", path: "/p/weekly/Base" },
  { id: "3", name: "Trip", group: null, path: "/p/Trip" },
];
const find = (reference: string, nearGroup?: string) =>
  Effect.runPromise(findProject(projects, reference, nearGroup));

test("a project is found by id, name, group and name, or a folder inside it", async () => {
  expect(await find("2")).toBe("2");
  expect(await find("trip")).toBe("3");
  expect(await find("daily/base")).toBe("1");
  expect(await find("base", "Weekly")).toBe("2");
  expect(await find("/p/Trip/effects")).toBe("3");
});

test("an unclear reference is refused", async () => {
  await expect(find("base")).rejects.toThrow("Several projects are called base");
  await expect(find("nope")).rejects.toThrow("There is no project called nope");
  await expect(find("/p/Trip-2")).rejects.toThrow("not in a project");
});
