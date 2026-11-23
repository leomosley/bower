import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { and, eq, isNotNull } from "drizzle-orm";
import { Effect, Schedule } from "effect";
import { song, type Database } from "~/lib/db";
import { MusicError, runMediaTool, ytDlpArgs, ytDlpPath } from "~/lib/music";
import { getSetting } from "~/lib/setting";

const downloadSong = Effect.fn("downloadSong")(function* (
  db: Database,
  track: typeof song.$inferSelect,
  location: string
) {
  const temporary = yield* Effect.acquireRelease(
    Effect.tryPromise({
      try: async () => {
        await mkdir(join(location, "audio"), { recursive: true });
        return mkdtemp(join(location, "audio", ".download-"));
      },
      catch: () =>
        new MusicError({ message: "Could not create the audio download directory.", status: 500 }),
    }),
    (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true }))
  );
  const executable = yield* Effect.promise(ytDlpPath);
  yield* runMediaTool(
    executable,
    [
      ...ytDlpArgs,
      "--no-playlist",
      "--match-filters",
      "!is_live",
      "--no-progress",
      "--socket-timeout",
      "20",
      "--retries",
      "2",
      "--max-filesize",
      "200M",
      "-f",
      "bestaudio/best",
      "-x",
      "--audio-format",
      "mp3",
      "--audio-quality",
      "0",
      "-o",
      join(temporary, "audio.%(ext)s"),
      "--",
      `https://www.youtube.com/watch?v=${track.sourceId}`,
    ],
    600_000
  );
  const temporaryFile = join(temporary, "audio.mp3");
  const probe = yield* runMediaTool(process.env.B0WER_FFPROBE ?? "ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    temporaryFile,
  ]);
  const durationMs = Math.round(Number(probe.trim()) * 1000);
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0 || durationMs > 86_400_000) {
    return yield* new MusicError({
      message: "The downloaded file has an invalid duration.",
      status: 502,
    });
  }
  const path = join(location, "audio", `${track.id}.mp3`);
  yield* Effect.tryPromise({
    try: async () => {
      await rename(temporaryFile, path);
      await db
        .update(song)
        .set({ filePath: path, durationMs, downloadStatus: "ready", downloadError: null })
        .where(eq(song.id, track.id));
    },
    catch: () => new MusicError({ message: "Could not save the downloaded audio.", status: 500 }),
  });
}, Effect.scoped);

export const startDownloadWorker = Effect.fn("startDownloadWorker")(function* (db: Database) {
  yield* Effect.promise(() =>
    db.update(song).set({ downloadStatus: "queued" }).where(eq(song.downloadStatus, "downloading"))
  );
  const work = Effect.gen(function* () {
    const setting = yield* getSetting(db);
    if (!setting.mediaLocation) {
      return;
    }
    const location = setting.mediaLocation;
    const tracks = yield* Effect.promise(() =>
      db
        .select()
        .from(song)
        .where(and(eq(song.downloadStatus, "queued"), isNotNull(song.sourceId)))
        .orderBy(song.createdAt)
        .limit(2)
    );
    yield* Effect.forEach(
      tracks,
      (track) =>
        Effect.gen(function* () {
          if (!track.sourceId) {
            return;
          }
          yield* Effect.promise(() =>
            db
              .update(song)
              .set({ downloadStatus: "downloading", downloadError: null })
              .where(eq(song.id, track.id))
          );
          yield* downloadSong(db, track, location).pipe(
            Effect.catch((error) =>
              Effect.promise(() =>
                db
                  .update(song)
                  .set({ downloadStatus: "failed", downloadError: error.message })
                  .where(eq(song.id, track.id))
              )
            )
          );
        }),
      { concurrency: 2 }
    );
  }).pipe(
    Effect.catchCause((cause) => Effect.logError(cause)),
    Effect.repeat(Schedule.spaced("1 second"))
  );
  yield* Effect.forkScoped(work);
});
