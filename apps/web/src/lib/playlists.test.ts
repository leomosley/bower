import { expect, test } from "bun:test";
import { filterPlaylists } from "~/lib/playlists";

const playlists = [
  {
    id: "old",
    name: "Morning jazz",
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-20T10:00:00.000Z",
    songCount: 0,
  },
  {
    id: "new",
    name: "Night drive",
    createdAt: "2026-11-22T10:00:00.000Z",
    updatedAt: "2026-11-22T10:00:00.000Z",
    songCount: 3,
  },
];

test("searches playlist names without case sensitivity", () => {
  expect(filterPlaylists(playlists, "  JAZZ ", "newest").map((item) => item.id)).toEqual(["old"]);
});

test("sorts newest first or oldest first without mutating the list", () => {
  expect(filterPlaylists(playlists, "", "newest").map((item) => item.id)).toEqual(["new", "old"]);
  expect(filterPlaylists(playlists, "", "oldest").map((item) => item.id)).toEqual(["old", "new"]);
  expect(playlists[0]?.id).toBe("old");
});
