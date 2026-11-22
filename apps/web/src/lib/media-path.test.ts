import { expect, test } from "bun:test";
import { mediaPathSuffix, withHomePrefix } from "~/lib/media-path";

test("clearing the editable suffix preserves ~/", () => {
  expect(withHomePrefix("")).toBe("~/");
  expect(withHomePrefix("bower")).toBe("~/bower");
});

test("pasting a home-relative path does not duplicate its prefix", () => {
  expect(withHomePrefix("~/Music/playlists")).toBe("~/Music/playlists");
  expect(withHomePrefix("/Music/")).toBe("~/Music/");
});

test("only the suffix appears in the editable input", () => {
  expect(mediaPathSuffix("~/bower")).toBe("bower");
  expect(mediaPathSuffix("~/")).toBe("");
});
