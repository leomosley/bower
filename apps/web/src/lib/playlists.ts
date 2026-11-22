import type { Playlist } from "~/lib/api";

export type PlaylistOrder = "newest" | "oldest";

export function filterPlaylists(
  playlists: readonly Playlist[],
  query: string,
  order: PlaylistOrder
) {
  const search = query.trim().toLocaleLowerCase();
  return playlists
    .filter((playlist) => playlist.name.toLocaleLowerCase().includes(search))
    .sort((a, b) =>
      order === "newest"
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt)
    );
}
