import { Effect, Schema } from "effect";

const healthSchema = Schema.Struct({
  application: Schema.Literal("b0wer"),
  healthy: Schema.Boolean,
});

class ApiError extends Schema.TaggedError<ApiError>()("ApiError", {
  message: Schema.String,
}) {}

export const getServerHealth = Effect.fn("getServerHealth")(function* () {
  const payload = yield* Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch("/api/health", { signal, cache: "no-store" });
      if (response.status !== 200 && response.status !== 503) {
        throw new Error(`Unexpected health response: ${response.status}`);
      }
      return (await response.json()) as unknown;
    },
    catch: () => new ApiError({ message: "Could not reach the b0wer API." }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: "3 seconds",
      orElse: () => new ApiError({ message: "The b0wer API did not respond." }),
    })
  );
  return yield* Schema.decodeUnknownEffect(healthSchema)(payload).pipe(
    Effect.mapError(() => new ApiError({ message: "Invalid response from the b0wer API." }))
  );
});
