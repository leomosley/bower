import { open, mkdir, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, normalize } from "node:path";
import { eq } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { setting, type Database } from "~/lib/db";

const inputSchema = Schema.Struct({
  mediaLocation: Schema.NonEmptyString.check(Schema.isPattern(/\S/), Schema.isPattern(/^[^\0]+$/)),
});

export class SettingError extends Schema.TaggedError<SettingError>()("SettingError", {
  message: Schema.String,
  status: Schema.Number,
}) {}

export const getSetting = Effect.fn("getSetting")(function* (db: Database) {
  const rows = yield* Effect.tryPromise({
    try: () =>
      db.select({ mediaLocation: setting.mediaLocation }).from(setting).where(eq(setting.id, 1)),
    catch: () => new SettingError({ message: "Could not read settings.", status: 500 }),
  });
  return { mediaLocation: rows[0]?.mediaLocation ?? null };
});

export const resolveMediaLocation = (input: string) => {
  const path = input.trim();
  if (path === "~") {
    return homedir();
  }
  if (path.startsWith("~/")) {
    return normalize(join(homedir(), path.slice(2)));
  }
  return isAbsolute(path) ? normalize(path) : null;
};

export const saveSetting = Effect.fn("saveSetting")(function* (db: Database, input: unknown) {
  const decoded = yield* Schema.decodeUnknownEffect(inputSchema)(input).pipe(
    Effect.mapError(() => new SettingError({ message: "Enter a media location.", status: 400 }))
  );
  const mediaLocation = resolveMediaLocation(decoded.mediaLocation);
  if (!mediaLocation) {
    return yield* new SettingError({
      message: "Use an absolute path or a path starting with ~/.",
      status: 400,
    });
  }
  yield* Effect.tryPromise({
    try: async () => {
      await mkdir(mediaLocation, { recursive: true });
      const probe = join(mediaLocation, `.b0wer-write-test-${crypto.randomUUID()}`);
      const file = await open(probe, "wx", 0o600);
      try {
        await file.writeFile("b0wer");
      } finally {
        await file.close();
        await unlink(probe);
      }
    },
    catch: () =>
      new SettingError({
        message: "Could not create or write to this directory. Check the path and permissions.",
        status: 400,
      }),
  }).pipe(Effect.uninterruptible);
  yield* Effect.tryPromise({
    try: () =>
      db
        .insert(setting)
        .values({ id: 1, mediaLocation })
        .onConflictDoUpdate({
          target: setting.id,
          set: { mediaLocation, updatedAt: new Date() },
        }),
    catch: () => new SettingError({ message: "Could not save settings.", status: 500 }),
  });
  return { mediaLocation };
});

export const handleSettingRequest = Effect.fn("handleSettingRequest")(function* (
  db: Database,
  request: Request
) {
  if (request.method === "GET") {
    return Response.json(yield* getSetting(db), { headers: { "cache-control": "no-store" } });
  }
  if (request.method !== "PUT") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, PUT" } });
  }
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return yield* new SettingError({ message: "Send settings as application/json.", status: 415 });
  }
  const input = yield* Effect.tryPromise({
    try: () => request.json() as Promise<unknown>,
    catch: () => new SettingError({ message: "Invalid JSON.", status: 400 }),
  });
  return Response.json(yield* saveSetting(db, input), { headers: { "cache-control": "no-store" } });
});
