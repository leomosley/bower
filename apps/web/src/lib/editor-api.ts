import { Schema } from "effect";
import { requestApi } from "~/lib/api";

const sourceSongSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  artist: Schema.NullOr(Schema.String),
  durationMs: Schema.NullOr(Schema.Number),
});
const sourcePlaylistSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  artist: Schema.NullOr(Schema.String),
  url: Schema.String,
});
const discoverySchema = Schema.Struct({
  title: Schema.String,
  songs: Schema.Array(sourceSongSchema),
  playlists: Schema.Array(sourcePlaylistSchema),
  limit: Schema.Number,
});
const songSchema = Schema.Struct({
  id: Schema.String,
  sourceId: Schema.NullOr(Schema.String),
  artworkUrl: Schema.optional(Schema.NullOr(Schema.String)),
  title: Schema.String,
  artist: Schema.NullOr(Schema.String),
  durationMs: Schema.NullOr(Schema.Number),
  status: Schema.String,
  error: Schema.NullOr(Schema.String),
  sourceUrl: Schema.NullOr(Schema.String),
  audioUrl: Schema.NullOr(Schema.String),
});
export const editorSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  updatedAt: Schema.String,
  songs: Schema.Array(songSchema),
  slots: Schema.Array(Schema.Struct({ position: Schema.Number, songId: Schema.String })),
  visual: Schema.NullOr(
    Schema.Struct({ id: Schema.String, name: Schema.String, url: Schema.String })
  ),
});
export type SourceSong = typeof sourceSongSchema.Type;
export type SourcePlaylist = typeof sourcePlaylistSchema.Type;
export type Discovery = typeof discoverySchema.Type;
export type Editor = typeof editorSchema.Type;
export type EditorSong = typeof songSchema.Type;
const endpoint = (id: string) => `/api/playlist/${id}/editor`;
export const getEditor = (id: string) =>
  requestApi(endpoint(id), editorSchema, "Invalid playlist response.");
export const searchMusic = (q: string, kind: "songs" | "playlists" | "playlist") =>
  requestApi(
    `/api/music/search?${new URLSearchParams({ q, kind })}`,
    discoverySchema,
    "Invalid music search response.",
    { timeoutMs: 75_000 }
  );
export const addToPool = (id: string, songs: readonly SourceSong[]) =>
  requestApi(`${endpoint(id)}/pool`, editorSchema, "Invalid playlist response.", {
    method: "POST",
    body: { songs },
    timeoutMs: 60_000,
  });
export const addToTrack = (id: string, songId: string) =>
  requestApi(`${endpoint(id)}/slot`, editorSchema, "Invalid playlist response.", {
    method: "POST",
    body: { songId },
  });
export const removeFromTrack = (id: string, position: number) =>
  requestApi(`${endpoint(id)}/slot/${position}`, editorSchema, "Invalid playlist response.", {
    method: "DELETE",
  });
export const retryDownload = (id: string, songId: string) =>
  requestApi(`${endpoint(id)}/retry`, editorSchema, "Invalid playlist response.", {
    method: "POST",
    body: { songId },
  });
export const uploadVisual = (id: string, file: File) => {
  const body = new FormData();
  body.set("file", file);
  return requestApi(`${endpoint(id)}/visual`, editorSchema, "Invalid playlist response.", {
    method: "POST",
    body,
    timeoutMs: 60_000,
  });
};
export const removeVisual = (id: string) =>
  requestApi(`${endpoint(id)}/visual`, editorSchema, "Invalid playlist response.", {
    method: "DELETE",
  });
