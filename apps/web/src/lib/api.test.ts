import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { Effect } from "effect";
import {
  createPlaylist,
  getDirectorySuggestions,
  getSetting,
  getServerHealth,
  saveMediaLocation,
} from "~/lib/api";

afterEach(() => mock.restore());

test("uses the same-origin health endpoint", async () => {
  const fetchMock = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ application: "b0wer", healthy: true, instanceId: "test", pid: 123 })
  );
  expect(await Effect.runPromise(getServerHealth())).toEqual({
    application: "b0wer",
    healthy: true,
  });
  expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/health");
});

test("accepts an unhealthy database response", async () => {
  spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ application: "b0wer", healthy: false }, { status: 503 })
  );
  expect((await Effect.runPromise(getServerHealth())).healthy).toBe(false);
});

test("rejects invalid health responses", async () => {
  spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ healthy: "yes" }));
  const error = await Effect.runPromise(Effect.flip(getServerHealth()));
  expect(error._tag).toBe("ApiError");
  expect(error.message).toBe("Invalid response from the bower API.");
});

test("reports API connection failures", async () => {
  spyOn(globalThis, "fetch").mockRejectedValue(new Error("Connection refused"));
  const error = await Effect.runPromise(Effect.flip(getServerHealth()));
  expect(error._tag).toBe("ApiError");
  expect(error.message).toBe("Could not reach the bower API.");
});

test("recognizes an unconfigured media location", async () => {
  spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ mediaLocation: null }));
  expect(await Effect.runPromise(getSetting())).toEqual({ mediaLocation: null });
});

test("saves the chosen location through the API", async () => {
  const fetchMock = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ mediaLocation: "/media/library" })
  );
  expect(await Effect.runPromise(saveMediaLocation("~/bower"))).toEqual({
    mediaLocation: "/media/library",
  });
  expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/setting");
  expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("PUT");
  expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
    mediaLocation: "~/bower",
  });
});

test("preserves validation errors for the setup form", async () => {
  spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ message: "Directory is not writable." }, { status: 400 })
  );
  const error = await Effect.runPromise(Effect.flip(saveMediaLocation("/media")));
  expect(error.message).toBe("Directory is not writable.");
});

test("creates playlists through the shared API", async () => {
  const fetchMock = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json(
      {
        id: "playlist",
        name: "Morning",
        createdAt: "2026-11-22T10:00:00.000Z",
        updatedAt: "2026-11-22T10:00:00.000Z",
        songCount: 0,
      },
      { status: 201 }
    )
  );
  expect((await Effect.runPromise(createPlaylist("Morning"))).name).toBe("Morning");
  expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/playlist");
  expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("POST");
});

test("fetches real directory suggestions from the server", async () => {
  const fetchMock = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ path: "~/Mu", directories: ["~/Music/"], error: null })
  );
  expect((await Effect.runPromise(getDirectorySuggestions("~/Mu"))).directories).toEqual([
    "~/Music/",
  ]);
  const url = new URL(String(fetchMock.mock.calls[0]?.[0]), "http://localhost:8888");
  expect(url.pathname).toBe("/api/directory");
  expect(url.searchParams.get("path")).toBe("~/Mu");
});
