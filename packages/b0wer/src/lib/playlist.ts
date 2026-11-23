import { desc, sql } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { playlist, playlistSlot, playlistSong, song, type Database } from "~/lib/db";

class PlaylistError extends Schema.TaggedError<PlaylistError>()("PlaylistError", {
  message: Schema.String,
  status: Schema.Number,
}) {}

const inputSchema = Schema.Struct({ name: Schema.NonEmptyString.check(Schema.isPattern(/\S/)) });
const columns = {
  id: playlist.id,
  name: playlist.name,
  createdAt: playlist.createdAt,
  updatedAt: playlist.updatedAt,
};

export const handlePlaylistRequest = Effect.fn("handlePlaylistRequest")(function* (
  db: Database,
  request: Request
) {
  if (request.method === "GET") {
    const rows = yield* Effect.tryPromise({
      try: () =>
        db
          .select({
            ...columns,
            songCount: sql<number>`(select count(*)::int from ${playlistSlot} where ${playlistSlot.playlistId} = ${playlist.id})`,
            isBusy: sql<boolean>`exists(select 1 from ${playlistSong} join ${song} on ${song.id} = ${playlistSong.songId} where ${playlistSong.playlistId} = ${playlist.id} and ${song.downloadStatus} in ('queued', 'downloading'))`,
          })
          .from(playlist)
          .orderBy(desc(playlist.createdAt)),
      catch: () => new PlaylistError({ message: "Could not load playlists.", status: 500 }),
    });
    return Response.json(rows, { headers: { "cache-control": "no-store" } });
  }
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, POST" } });
  }
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return yield* new PlaylistError({
      message: "Send the playlist as application/json.",
      status: 415,
    });
  }
  const body = yield* Effect.tryPromise({
    try: () => request.json() as Promise<unknown>,
    catch: () => new PlaylistError({ message: "Invalid JSON.", status: 400 }),
  });
  const input = yield* Schema.decodeUnknownEffect(inputSchema)(body).pipe(
    Effect.mapError(() => new PlaylistError({ message: "Enter a playlist name.", status: 400 }))
  );
  const [created] = yield* Effect.tryPromise({
    try: () => db.insert(playlist).values({ name: input.name.trim() }).returning(columns),
    catch: () => new PlaylistError({ message: "Could not create the playlist.", status: 500 }),
  });
  if (!created) {
    return yield* new PlaylistError({ message: "Could not create the playlist.", status: 500 });
  }
  return Response.json({ ...created, songCount: 0, isBusy: false }, { status: 201 });
});
