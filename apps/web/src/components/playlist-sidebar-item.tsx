import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ListMusicIcon } from "lucide-react";
import { SidebarMenuButton, SidebarMenuItem } from "~/components/ui/sidebar";
import { Spinner } from "~/components/ui/spinner";
import type { Playlist } from "~/lib/api";
import { relativeUpdatedAt, songCountLabel } from "~/lib/playlist-summary";

export function PlaylistSidebarItem({
  playlist,
  now,
  active,
  working = false,
  disabled,
  onSelect,
}: {
  playlist: Playlist;
  now: number;
  active: boolean;
  working?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const titleRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);
  useEffect(() => {
    const title = titleRef.current;
    if (!title) {
      return;
    }
    const measure = () => setOverflow(Math.max(0, title.scrollWidth - title.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(title);
    return () => observer.disconnect();
  }, [playlist.name]);

  const count = songCountLabel(playlist.songCount);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        size="lg"
        className="playlist-sidebar-item group-data-[collapsible=icon]:min-h-0 group-data-[collapsible=icon]:justify-center"
        isActive={active}
        disabled={disabled}
        onClick={onSelect}
        tooltip={playlist.name}
        title={playlist.name}
        aria-label={`${playlist.name}, ${count}`}
        aria-current={active ? "true" : undefined}
      >
        <ListMusicIcon className="hidden group-data-[collapsible=icon]:block" aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col gap-1 group-data-[collapsible=icon]:hidden">
          <span className="flex min-w-0 items-start justify-between gap-3">
            <span
              className="playlist-name min-w-0 flex-1"
              data-overflow={overflow > 0}
              style={
                {
                  "--playlist-scroll-distance": `${-overflow}px`,
                  "--playlist-scroll-duration": `${overflow / 20 + 2}s`,
                } as CSSProperties
              }
            >
              <span ref={titleRef} className="playlist-name-static block truncate">
                {playlist.name}
              </span>
              <span className="playlist-name-scrolling" aria-hidden="true">
                {playlist.name}
              </span>
            </span>
            {working ? (
              <span className="shrink-0 text-muted-foreground" title="Working on playlist">
                <Spinner aria-label="Working on playlist" />
              </span>
            ) : (
              <time
                dateTime={playlist.updatedAt}
                title={new Date(playlist.updatedAt).toLocaleString()}
                className="shrink-0 text-xs font-normal text-muted-foreground"
              >
                <span className="sr-only">Updated </span>
                {relativeUpdatedAt(playlist.updatedAt, now)}
              </time>
            )}
          </span>
          <span className="text-xs font-normal text-muted-foreground">{count}</span>
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
