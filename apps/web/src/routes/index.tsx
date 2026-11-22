import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: PlaylistEditor });

function PlaylistEditor() {
  return <main aria-label="Playlist editor" className="min-h-0 flex-1" />;
}
