import { useEffect, useReducer, useState } from "react";
import { Effect, Schedule } from "effect";
import {
  ArrowDownWideNarrowIcon,
  ArrowUpNarrowWideIcon,
  SearchIcon,
  SettingsIcon,
  SquarePenIcon,
} from "lucide-react";
import { NewPlaylistDialog } from "~/components/new-playlist-dialog";
import { ServerConnectivity } from "~/components/server-connectivity";
import { PlaylistSidebarItem } from "~/components/playlist-sidebar-item";
import { useWorkspace } from "~/components/workspace";
import { Button } from "~/components/ui/button";
import { FieldError } from "~/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/components/ui/input-group";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarTrigger,
} from "~/components/ui/sidebar";
import { getPlaylists, type Playlist } from "~/lib/api";
import { filterPlaylists, type PlaylistOrder } from "~/lib/playlists";

export function PlaylistSidebar() {
  const workspace = useWorkspace();
  const [playlists, setPlaylists] = useState<readonly Playlist[]>([]);
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<PlaylistOrder>("newest");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, reload] = useReducer((value: number) => value + 1, 0);
  const [now, setNow] = useState(Date.now);
  const hasDownloads = playlists.some((playlist) => playlist.isBusy);

  useEffect(() => {
    const controller = new AbortController();
    void Effect.runPromise(
      Effect.sync(() => setNow(Date.now())).pipe(Effect.repeat(Schedule.spaced("30 seconds"))),
      { signal: controller.signal }
    ).catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!workspace.ready) {
      return;
    }
    const controller = new AbortController();
    setError(null);
    const load = getPlaylists().pipe(
      Effect.match({
        onFailure: (error) => setError(error.message),
        onSuccess: (playlists) => setPlaylists(playlists),
      })
    );
    void Effect.runPromise(
      hasDownloads ? load.pipe(Effect.repeat(Schedule.spaced("2 seconds"))) : load,
      { signal: controller.signal }
    ).catch(() => {
      if (!controller.signal.aborted) {
        setError("Could not load playlists.");
      }
    });
    return () => controller.abort();
  }, [workspace.ready, attempt, workspace.playlistRevision, hasDownloads]);

  const visiblePlaylists = filterPlaylists(playlists, query, order);

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-12 flex-row items-center gap-1 px-2">
          <SidebarTrigger disabled={!workspace.ready} />
          <span className="text-sm font-medium group-data-[collapsible=icon]:hidden">bower</span>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="gap-2">
            <div role="toolbar" aria-label="Playlist controls" className="flex items-center gap-1">
              <InputGroup variant="ghost" className="flex-1 group-data-[collapsible=icon]:hidden">
                <InputGroupInput
                  aria-label="Search playlists by name"
                  placeholder="Search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  disabled={!workspace.ready}
                />
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
              </InputGroup>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={!workspace.ready}
                aria-label={order === "newest" ? "Sort oldest first" : "Sort newest first"}
                aria-pressed={order === "oldest"}
                title={order === "newest" ? "Newest first" : "Oldest first"}
                onClick={() => setOrder(order === "newest" ? "oldest" : "newest")}
                className="group-data-[collapsible=icon]:hidden"
              >
                {order === "newest" ? <ArrowDownWideNarrowIcon /> : <ArrowUpNarrowWideIcon />}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={!workspace.ready}
                onClick={() => setCreating(true)}
                aria-label="New playlist"
                title="New playlist"
              >
                <SquarePenIcon />
              </Button>
            </div>
            <SidebarGroupContent>
              {error && (
                <div className="flex flex-col gap-2 group-data-[collapsible=icon]:hidden">
                  <FieldError>{error}</FieldError>
                  <Button variant="ghost" size="sm" disabled={!workspace.ready} onClick={reload}>
                    Try again
                  </Button>
                </div>
              )}
              <nav aria-label="Playlists">
                <SidebarMenu>
                  {visiblePlaylists.map((playlist) => (
                    <PlaylistSidebarItem
                      key={playlist.id}
                      playlist={playlist}
                      now={now}
                      disabled={!workspace.ready}
                      active={workspace.selectedPlaylistId === playlist.id}
                      working={
                        Boolean(playlist.isBusy) ||
                        workspace.workingPlaylistIds.includes(playlist.id)
                      }
                      onSelect={() => workspace.selectPlaylist(playlist.id)}
                    />
                  ))}
                </SidebarMenu>
              </nav>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="flex-row items-center justify-between group-data-[collapsible=icon]:flex-col">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Settings"
            title="Settings"
            disabled={!workspace.ready}
            onClick={workspace.openSettings}
          >
            <SettingsIcon />
          </Button>
          <ServerConnectivity />
        </SidebarFooter>
      </Sidebar>
      <NewPlaylistDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(playlist) => {
          setPlaylists((current) => [playlist, ...current]);
          workspace.selectPlaylist(playlist.id);
          setQuery("");
          reload();
        }}
      />
    </>
  );
}
