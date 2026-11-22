import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { Effect } from "effect";
import { getServerHealth } from "~/lib/api";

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
  expect(error.message).toBe("Invalid response from the b0wer API.");
});

test("reports API connection failures", async () => {
  spyOn(globalThis, "fetch").mockRejectedValue(new Error("Connection refused"));
  const error = await Effect.runPromise(Effect.flip(getServerHealth()));
  expect(error._tag).toBe("ApiError");
  expect(error.message).toBe("Could not reach the b0wer API.");
});
