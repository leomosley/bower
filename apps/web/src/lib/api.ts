import { Effect, Schema } from "effect";

const healthSchema = Schema.Struct({
  application: Schema.Literal("b0wer"),
  healthy: Schema.Boolean,
});
const settingSchema = Schema.Struct({ mediaLocation: Schema.NullOr(Schema.NonEmptyString) });
const playlistSchema = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.NonEmptyString,
  createdAt: Schema.String,
  updatedAt: Schema.String,
  songCount: Schema.Number.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  isBusy: Schema.optional(Schema.Boolean),
});
const errorSchema = Schema.Struct({ message: Schema.String });
const directorySchema = Schema.Struct({
  path: Schema.String.check(Schema.isPattern(/^~\//)),
  directories: Schema.Array(Schema.String.check(Schema.isPattern(/^~\//))),
  error: Schema.NullOr(Schema.String),
});

export type Setting = typeof settingSchema.Type;
export type Playlist = typeof playlistSchema.Type;

export class ApiError extends Schema.TaggedError<ApiError>()("ApiError", {
  message: Schema.String,
}) {}

export const requestApi = Effect.fnUntraced(function* <A>(
  path: string,
  schema: Schema.Codec<A, unknown>,
  invalidMessage: string,
  options: {
    method?: "GET" | "PUT" | "POST" | "DELETE";
    body?: unknown;
    allowUnhealthy?: boolean;
    timeoutMs?: number;
  } = {}
) {
  const { response, payload } = yield* Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch(path, {
        method: options.method ?? "GET",
        signal,
        cache: "no-store",
        ...(options.body === undefined
          ? {}
          : options.body instanceof FormData
            ? { body: options.body }
            : {
                headers: { "content-type": "application/json" },
                body: JSON.stringify(options.body),
              }),
      });
      return { response, payload: (await response.json()) as unknown };
    },
    catch: () => new ApiError({ message: "Could not reach the bower API." }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: options.timeoutMs ?? 10_000,
      orElse: () => new ApiError({ message: "The bower API did not respond." }),
    })
  );
  if (!response.ok && !(options.allowUnhealthy && response.status === 503)) {
    const error = yield* Schema.decodeUnknownEffect(errorSchema)(payload).pipe(
      Effect.catch(() => Effect.succeed({ message: "The request failed." }))
    );
    return yield* new ApiError({ message: error.message });
  }
  return yield* Schema.decodeUnknownEffect(schema)(payload).pipe(
    Effect.mapError(() => new ApiError({ message: invalidMessage }))
  );
});

export const getServerHealth = () =>
  requestApi("/api/health", healthSchema, "Invalid response from the bower API.", {
    allowUnhealthy: true,
    timeoutMs: 3_000,
  });
export const getSetting = () =>
  requestApi("/api/setting", settingSchema, "Invalid settings response.");
export const saveMediaLocation = (mediaLocation: string) =>
  requestApi("/api/setting", settingSchema, "Invalid settings response.", {
    method: "PUT",
    body: { mediaLocation },
  });
export const getPlaylists = () =>
  requestApi("/api/playlist", Schema.Array(playlistSchema), "Invalid playlist response.");
export const createPlaylist = (name: string) =>
  requestApi("/api/playlist", playlistSchema, "Invalid playlist response.", {
    method: "POST",
    body: { name },
  });

export const getDirectorySuggestions = (path: string) =>
  requestApi(
    `/api/directory?${new URLSearchParams({ path })}`,
    directorySchema,
    "Invalid directory response.",
    { timeoutMs: 3_000 }
  );
