import { expect, test } from "bun:test";
import { sourceTrack, youtubeInput } from "~/lib/music";

test("limits discovery to canonical YouTube sources and excludes unavailable or live entries", () => {
  expect(youtubeInput("https://youtu.be/jNQXAC9IVRw", "songs")).toBe(
    "https://www.youtube.com/watch?v=jNQXAC9IVRw"
  );
  expect(youtubeInput("https://www.youtube.com/watch?v=jNQXAC9IVRw&list=PL_test", "playlist")).toBe(
    "https://www.youtube.com/playlist?list=PL_test"
  );
  for (const input of [
    "https://127.0.0.1/private",
    "https://youtube.com.evil.test/watch?v=jNQXAC9IVRw",
    "https://user@youtube.com/watch?v=jNQXAC9IVRw",
    "",
  ]) {
    expect(() => youtubeInput(input, "songs")).toThrow();
  }
  expect(sourceTrack({ id: "jNQXAC9IVRw", title: "Live", live_status: "is_live" })).toBeNull();
  expect(sourceTrack({ id: "jNQXAC9IVRw", title: "[Private video]" })).toBeNull();
  expect(sourceTrack({ id: "jNQXAC9IVRw", title: "Track", duration: 12.5 })?.durationMs).toBe(
    12500
  );
});
