import { expect, test } from "bun:test";
import { slotAtTime, timelineSlots } from "~/lib/timeline";
import type { Editor } from "~/lib/editor-api";

test("builds contiguous playback from slots, not the selection pool, including repeated songs", () => {
  const song = (id: string, durationMs: number) => ({
    id,
    sourceId: null,
    title: id,
    artist: null,
    durationMs,
    status: "ready",
    error: null,
    sourceUrl: null,
    audioUrl: `/audio/${id}`,
  });
  const editor: Editor = {
    id: "test",
    name: "Test",
    updatedAt: "",
    visual: null,
    songs: [song("a", 10000), song("unused", 30000), song("b", 20000)],
    slots: [
      { position: 1, songId: "a" },
      { position: 3, songId: "b" },
      { position: 4, songId: "a" },
    ],
  };
  const slots = timelineSlots(editor);
  expect(slots.map(({ start, end }) => [start, end])).toEqual([
    [0, 10],
    [10, 30],
    [30, 40],
  ]);
  expect(slotAtTime(slots, 10)?.song.id).toBe("b");
  expect(slotAtTime(slots, 40)?.position).toBe(4);
  expect(slotAtTime([], 0)).toBeUndefined();
});
