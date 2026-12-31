import { expect, test } from "bun:test";
import { nextProjectName } from "../src/projects/names.ts";

test("a new project takes the first free name, ignoring case and spaces", () => {
  expect(nextProjectName([])).toBe("New Project");
  expect(nextProjectName(["new project ", "New Project 2"])).toBe("New Project 1");
  expect(nextProjectName(["Base copy"], "Base copy")).toBe("Base copy 1");
});
