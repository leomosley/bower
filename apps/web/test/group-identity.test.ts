import { expect, test } from "bun:test";
import { groupColor, groupMonogram } from "../src/sidebar/group-identity.ts";

test("a group is marked by its initials, or one character in scripts that need no more", () => {
  const marks = ["daily-video", "Paseo", "web2 app", "x", "健康顾问", "!!"].map(groupMonogram);
  expect(marks).toEqual(["DV", "PO", "W2", "XX", "健", "GG"]);
});

test("a group keeps its colour whatever its letter case", () => {
  expect(groupColor("Daily Video")).toBe(groupColor("daily video "));
});
