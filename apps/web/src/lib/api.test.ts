import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { Effect } from "effect";
import { getServerHealth, saveMediaLocation } from "~/lib/api";

afterEach(() => mock.restore());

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

test("preserves validation errors for the setup form", async () => {
  spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ message: "Directory is not writable." }, { status: 400 })
  );
  const error = await Effect.runPromise(Effect.flip(saveMediaLocation("/media")));
  expect(error.message).toBe("Directory is not writable.");
});
