import { expect, test } from "bun:test";
import { relativeUpdatedAt, songCountLabel } from "~/lib/playlist-summary";

test("labels empty playlists and handles song plurals", () => {
  expect(songCountLabel(0)).toBe("Blank");
  expect(songCountLabel(1)).toBe("1 song");
  expect(songCountLabel(12)).toBe("12 songs");
});

test("formats compact relative update times across unit boundaries", () => {
  const timestamp = "2026-11-20T10:00:00.000Z";
  const start = Date.parse(timestamp);
  const examples = [
    [0, "now"],
    [59, "now"],
    [60, "1m"],
    [240, "4m"],
    [3600, "1h"],
    [86400, "1d"],
    [604800, "1w"],
    [2592000, "1mo"],
    [31536000, "1y"],
  ] as const;
  for (const [seconds, label] of examples) {
    expect(relativeUpdatedAt(timestamp, start + seconds * 1000)).toBe(label);
  }
  expect(relativeUpdatedAt(timestamp, start - 1000)).toBe("now");
  expect(relativeUpdatedAt("invalid", start)).toBe("Unknown");
});
