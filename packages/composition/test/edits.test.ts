import type { Edit } from "@b0wer/contracts";
import { describe, expect, test } from "bun:test";
import {
  applyEdits,
  emptyComposition,
  evaluateParam,
  type FindMedia,
  needsReload,
  parseComposition,
  silence,
} from "../src/index.ts";

const media: FindMedia = (id) =>
  ({
    owl: {
      kind: "video" as const,
      name: "owl.mp4",
      src: "media/owl.mp4",
      duration: 10,
      width: 1920,
      height: 1080,
      hasAudio: true,
    },
    song: {
      kind: "audio" as const,
      name: "song.mp3",
      src: "media/song.mp3",
      duration: 30,
      width: null,
      height: null,
      hasAudio: true,
    },
    short: {
      kind: "video" as const,
      name: "short.mp4",
      src: "media/short.mp4",
      duration: 5,
      width: 1080,
      height: 1920,
      hasAudio: false,
    },
  })[id];

const edit = (html: string, ...edits: ReadonlyArray<Edit>) => applyEdits(html, edits, media);
const empty = emptyComposition({ width: 1080, height: 1920 });
const withOwl = edit(empty, { _tag: "AddMedia", mediaId: "owl", start: 0 });

const clipsOf = (html: string) => parseComposition(html).clips;

describe("editing a composition", () => {
  test("adds media filling the canvas and grows the duration", () => {
    const composition = parseComposition(
      edit(withOwl, { _tag: "AddMedia", mediaId: "song", start: 2 })
    );
    expect(composition.duration).toBe(32);
    expect(composition.clips).toMatchObject([
      { id: "video-1", box: { x: 0, y: 0, width: 1080, height: 1920 }, track: 0, muted: false },
      { id: "audio-1", start: 2, duration: 30, track: 100 },
    ]);
  });

  test("moves a clip to a free track when it would overlap", () => {
    const [, second] = clipsOf(edit(withOwl, { _tag: "AddMedia", mediaId: "owl", start: 5 }));
    expect(second).toMatchObject({ start: 5, track: 1 });
  });

  test("splits the source, the timing and the keys", () => {
    const keyed = edit(
      withOwl,
      { _tag: "UpdateClip", id: "video-1", change: { rate: 2, fadeIn: 1, fadeOut: 1 } },
      {
        _tag: "UpdateClip",
        id: "video-1",
        change: {
          motion: {
            scale: {
              keys: [
                { time: 0, value: 0, ease: "linear" },
                { time: 4, value: 4, ease: "linear" },
              ],
            },
          },
        },
      },
      { _tag: "SplitClip", id: "video-1", time: 1 }
    );
    const [first, second] = clipsOf(keyed);
    expect(first).toMatchObject({ start: 0, duration: 1, mediaStart: 0, fadeIn: 1, fadeOut: 0 });
    expect(second).toMatchObject({ start: 1, duration: 4, mediaStart: 2, fadeIn: 0, fadeOut: 1 });
    expect(evaluateParam(second?.motion.scale ?? 0, 0, silence)).toBeCloseTo(1);
    expect(evaluateParam(second?.motion.scale ?? 0, 2, silence)).toBeCloseTo(3);
  });

  test("never trims before the start of the source", () => {
    const moved = edit(withOwl, { _tag: "UpdateClip", id: "video-1", change: { start: 5 } });
    const [clip] = clipsOf(edit(moved, { _tag: "TrimClip", id: "video-1", start: 1, end: 9 }));
    expect(clip).toMatchObject({ start: 5, duration: 4, mediaStart: 0 });
  });

  test("replaces the file of a clip and keeps the rest of it", () => {
    const styled = edit(withOwl, {
      _tag: "UpdateClip",
      id: "video-1",
      change: { start: 1, duration: 3, mediaStart: 6, motion: { scale: 2 } },
    });
    const [clip] = clipsOf(edit(styled, { _tag: "ReplaceMedia", id: "video-1", mediaId: "short" }));
    expect(clip).toMatchObject({
      id: "video-1",
      name: "short.mp4",
      src: "media/short.mp4",
      start: 1,
      duration: 3,
      mediaStart: 2,
      muted: true,
      motion: { scale: 2 },
    });
  });

  test("refuses to replace a clip with another kind of media", () => {
    expect(() => edit(withOwl, { _tag: "ReplaceMedia", id: "video-1", mediaId: "song" })).toThrow(
      "video-1 is video, but song.mp3 is audio"
    );
  });

  test("keeps full frame clips full frame when the canvas changes", () => {
    const wide = parseComposition(edit(withOwl, { _tag: "SetCanvas", width: 1920, height: 1080 }));
    expect(wide).toMatchObject({ width: 1920, height: 1080 });
    expect(wide.clips[0]?.box).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
  });

  test("keeps markup it does not understand", () => {
    const custom = withOwl.replace("</body>", '<script>window.mine = "a < b";</script></body>');
    expect(edit(custom, { _tag: "AddText", text: "Hi & bye", start: 1 })).toContain(
      'window.mine = "a < b";'
    );
  });

  test("refuses to split outside the clip", () => {
    expect(() => edit(withOwl, { _tag: "SplitClip", id: "video-1", time: 20 })).toThrow(
      "Move the playhead inside the clip"
    );
  });
});

test("the preview reloads only for changes it cannot apply while playing", () => {
  const change = (part: object): string =>
    edit(withOwl, { _tag: "UpdateClip", id: "video-1", change: part });
  expect(needsReload(withOwl, change({ volume: 0.5, motion: { scale: 2 } }))).toBe(false);
  expect(needsReload(withOwl, change({ start: 3 }))).toBe(true);
});
