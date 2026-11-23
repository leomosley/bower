import { mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { Effect, Schema } from "effect";
import {
  playlist,
  playlistSlot,
  playlistSong,
  playlistVisual,
  song,
  visual,
  type Database,
} from "~/lib/db";
import { discoverMusic, MusicError, runMediaTool, sourceTrackSchema } from "~/lib/music";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const selectionSchema = Schema.Struct({
  songs: Schema.Array(sourceTrackSchema).check(Schema.isMinLength(1), Schema.isMaxLength(500)),
});
const slotSchema = Schema.Struct({ songId: Schema.String.check(Schema.isPattern(uuid)) });

async function jsonBody<A>(request: Request, schema: Schema.Codec<A, unknown>) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    throw new MusicError({ message: "Send application/json.", status: 415 });
  }
  try {
    return Schema.decodeUnknownSync(schema)(await request.json());
  } catch {
    throw new MusicError({ message: "Invalid request body.", status: 400 });
  }
}

export async function readEditor(db: Database, id: string) {
  const [project] = await db.select().from(playlist).where(eq(playlist.id, id));
  if (!project) {
    throw new MusicError({ message: "Playlist not found.", status: 404 });
  }
  const selected = await db
    .select({ song })
    .from(playlistSong)
    .innerJoin(song, eq(song.id, playlistSong.songId))
    .where(eq(playlistSong.playlistId, id))
    .orderBy(asc(playlistSong.addedAt), asc(song.id));
  const slots = await db
    .select({ position: playlistSlot.position, songId: playlistSlot.songId })
    .from(playlistSlot)
    .where(eq(playlistSlot.playlistId, id))
    .orderBy(asc(playlistSlot.position));
  const [image] = await db
    .select({ id: visual.id, name: visual.name })
    .from(playlistVisual)
    .innerJoin(visual, eq(visual.id, playlistVisual.visualId))
    .where(eq(playlistVisual.playlistId, id))
    .limit(1);
  return {
    id: project.id,
    name: project.name,
    updatedAt: project.updatedAt.toISOString(),
    songs: selected.map(({ song: track }) => ({
      id: track.id,
      sourceId: track.sourceId,
      artworkUrl:
        track.artworkUrl ??
        (track.sourceId ? `https://i.ytimg.com/vi/${track.sourceId}/mqdefault.jpg` : null),
      title: track.title,
      artist: track.artist,
      durationMs: track.durationMs,
      status: track.downloadStatus,
      error: track.downloadError,
      sourceUrl: track.sourceUrl,
      audioUrl:
        track.downloadStatus === "ready" && track.filePath ? `/api/media/audio/${track.id}` : null,
    })),
    slots,
    visual: image ? { ...image, url: `/api/media/image/${image.id}` } : null,
  };
}

export function imageType(bytes: Uint8Array) {
  if (
    bytes.length >= 8 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)
  ) {
    return { mime: "image/png", extension: "png" };
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return { mime: "image/jpeg", extension: "jpg" };
  }
  if (
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  ) {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

export const handleEditorRequest = Effect.fn("handleEditorRequest")(function* (
  db: Database,
  request: Request,
  location: string
) {
  const url = new URL(request.url);
  if (url.pathname === "/api/music/search" && request.method === "GET") {
    const kind = url.searchParams.get("kind");
    return Response.json(
      yield* discoverMusic(
        url.searchParams.get("q") ?? "",
        kind === "playlists" ? "playlists" : kind === "playlist" ? "playlist" : "songs"
      )
    );
  }
  const media = url.pathname.match(/^\/api\/media\/(audio|image)\/([\w-]+)$/);
  if (media && request.method === "GET") {
    if (!uuid.test(media[2]!)) {
      return new Response("Not found", { status: 404 });
    }
    const rows = yield* Effect.promise(() =>
      media[1] === "audio"
        ? db.select({ filePath: song.filePath }).from(song).where(eq(song.id, media[2]!))
        : db.select({ filePath: visual.filePath }).from(visual).where(eq(visual.id, media[2]!))
    );
    const path = rows[0]?.filePath;
    if (!path || !(yield* Effect.promise(() => Bun.file(path).exists()))) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(Bun.file(path), {
      headers: {
        "x-content-type-options": "nosniff",
        "cache-control": "private, max-age=3600",
        "content-type": media[1] === "audio" ? "audio/mpeg" : Bun.file(path).type,
      },
    });
  }
  const match = url.pathname.match(
    /^\/api\/playlist\/([\w-]+)\/editor(?:\/(pool|slot|visual|retry)(?:\/([\w-]+))?)?$/
  );
  if (!match || !uuid.test(match[1]!)) {
    return new Response("Not found", { status: 404 });
  }
  const id = match[1]!;
  return yield* Effect.tryPromise({
    try: async () => {
      const [exists] = await db
        .select({ id: playlist.id })
        .from(playlist)
        .where(eq(playlist.id, id));
      if (!exists) {
        throw new MusicError({ message: "Playlist not found.", status: 404 });
      }
      const action = match[2];
      if (request.method === "GET" && !action) {
        return Response.json(await readEditor(db, id), {
          headers: { "cache-control": "no-store" },
        });
      }
      if (request.method === "POST" && action === "pool") {
        const input = await jsonBody(request, selectionSchema);
        await db.transaction(async (tx) => {
          await tx.select().from(playlist).where(eq(playlist.id, id)).for("update");
          const [latest] = await tx
            .select({ addedAt: playlistSong.addedAt })
            .from(playlistSong)
            .where(eq(playlistSong.playlistId, id))
            .orderBy(desc(playlistSong.addedAt))
            .limit(1);
          const addedAt = Math.max(Date.now(), (latest?.addedAt.getTime() ?? 0) + 1);
          for (const [index, item] of input.songs.entries()) {
            const [track] = await tx
              .insert(song)
              .values({
                title: item.title,
                artist: item.artist,
                durationMs: item.durationMs,
                sourceId: item.id,
                artworkUrl: `https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`,
                sourceUrl: `https://www.youtube.com/watch?v=${item.id}`,
              })
              .onConflictDoUpdate({ target: song.sourceId, set: { sourceId: item.id } })
              .returning({ id: song.id });
            await tx
              .insert(playlistSong)
              .values({ playlistId: id, songId: track!.id, addedAt: new Date(addedAt + index) })
              .onConflictDoNothing();
          }
          await tx.update(playlist).set({ updatedAt: new Date() }).where(eq(playlist.id, id));
        });
      } else if (request.method === "POST" && action === "slot") {
        const input = await jsonBody(request, slotSchema);
        await db.transaction(async (tx) => {
          await tx.select().from(playlist).where(eq(playlist.id, id)).for("update");
          const [selected] = await tx
            .select({ id: song.id })
            .from(playlistSong)
            .innerJoin(song, eq(song.id, playlistSong.songId))
            .where(
              and(
                eq(playlistSong.playlistId, id),
                eq(song.id, input.songId),
                eq(song.downloadStatus, "ready")
              )
            );
          if (!selected) {
            throw new MusicError({
              message: "Wait for the selected song to finish downloading.",
              status: 409,
            });
          }
          const [last] = await tx
            .select({ position: sql<number>`coalesce(max(${playlistSlot.position}), 0)::int` })
            .from(playlistSlot)
            .where(eq(playlistSlot.playlistId, id));
          await tx
            .insert(playlistSlot)
            .values({ playlistId: id, songId: input.songId, position: last!.position + 1 });
          await tx.update(playlist).set({ updatedAt: new Date() }).where(eq(playlist.id, id));
        });
      } else if (request.method === "DELETE" && action === "slot" && /^\d+$/.test(match[3] ?? "")) {
        await db.transaction(async (tx) => {
          await tx.select().from(playlist).where(eq(playlist.id, id)).for("update");
          await tx
            .delete(playlistSlot)
            .where(
              and(eq(playlistSlot.playlistId, id), eq(playlistSlot.position, Number(match[3])))
            );
          await tx.update(playlist).set({ updatedAt: new Date() }).where(eq(playlist.id, id));
        });
      } else if (request.method === "POST" && action === "retry") {
        const input = await jsonBody(request, slotSchema);
        const [selected] = await db
          .select()
          .from(playlistSong)
          .where(and(eq(playlistSong.playlistId, id), eq(playlistSong.songId, input.songId)));
        if (!selected) {
          throw new MusicError({ message: "Song not in this selection pool.", status: 404 });
        }
        await db
          .update(song)
          .set({ downloadStatus: "queued", downloadError: null })
          .where(and(eq(song.id, input.songId), eq(song.downloadStatus, "failed")));
      } else if (request.method === "DELETE" && action === "visual") {
        await db.transaction(async (tx) => {
          await tx.select().from(playlist).where(eq(playlist.id, id)).for("update");
          await tx.delete(playlistVisual).where(eq(playlistVisual.playlistId, id));
          await tx.update(playlist).set({ updatedAt: new Date() }).where(eq(playlist.id, id));
        });
      } else if (request.method === "POST" && action === "visual") {
        const data = await request.formData();
        const file = data.get("file");
        if (!file || typeof file === "string" || !file.size || file.size > 20 * 1024 * 1024) {
          throw new MusicError({
            message: "Choose a PNG, JPEG or WebP image under 20 MB.",
            status: 400,
          });
        }
        const type = imageType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
        if (!type) {
          throw new MusicError({ message: "Choose a PNG, JPEG or WebP image.", status: 400 });
        }
        const visualId = crypto.randomUUID();
        await mkdir(join(location, "visual"), { recursive: true });
        const path = join(location, "visual", `${visualId}.${type.extension}`);
        try {
          await Bun.write(path, file);
          const output = await Effect.runPromise(
            runMediaTool(process.env.B0WER_FFPROBE ?? "ffprobe", [
              "-v",
              "error",
              "-select_streams",
              "v:0",
              "-show_entries",
              "stream=width,height",
              "-of",
              "json",
              path,
            ])
          );
          const dimensions = JSON.parse(output).streams?.[0];
          if (
            !dimensions?.width ||
            !dimensions.height ||
            dimensions.width * dimensions.height > 50_000_000
          ) {
            throw new MusicError({
              message: "The image is invalid or exceeds 50 megapixels.",
              status: 400,
            });
          }
          await db.transaction(async (tx) => {
            await tx.select().from(playlist).where(eq(playlist.id, id)).for("update");
            await tx.insert(visual).values({
              id: visualId,
              name: file.name.slice(0, 500),
              filePath: path,
              mimeType: type.mime,
              width: dimensions.width,
              height: dimensions.height,
            });
            await tx.delete(playlistVisual).where(eq(playlistVisual.playlistId, id));
            await tx.insert(playlistVisual).values({ playlistId: id, visualId });
            await tx.update(playlist).set({ updatedAt: new Date() }).where(eq(playlist.id, id));
          });
        } catch (error) {
          await unlink(path).catch(() => undefined);
          throw error;
        }
      } else {
        return new Response("Method not allowed", { status: 405 });
      }
      return Response.json(await readEditor(db, id));
    },
    catch: (error) =>
      error instanceof MusicError
        ? error
        : new MusicError({ message: "Could not update the playlist editor.", status: 500 }),
  });
});
