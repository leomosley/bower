import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Effect } from "effect";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { EditorControl, EditorHint } from "~/components/editor-control";
import type { EditorMutation } from "~/components/editor-media";
import { SongArtwork } from "~/components/song-artwork";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Field, FieldError } from "~/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "~/components/ui/input-group";
import { Popover, PopoverContent, PopoverTitle } from "~/components/ui/popover";
import { Spinner } from "~/components/ui/spinner";
import { Skeleton } from "~/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import {
  addToPool,
  searchMusic,
  type Discovery,
  type Editor,
  type SourcePlaylist,
} from "~/lib/editor-api";
import { formatTime } from "~/lib/timeline";

const activityLabels = {
  idle: "",
  "searching-songs": "Searching songs…",
  "searching-playlists": "Searching playlists…",
  "loading-playlist": "Loading playlist songs…",
  "loading-song": "Loading song…",
};

export function MusicSearch({
  editor,
  mutate,
  busy,
  searchRef,
}: {
  editor: Editor;
  mutate: EditorMutation;
  busy: boolean;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const [query, setQuery] = useState("");
  const popupId = useId();
  const [kind, setKind] = useState<"songs" | "playlists">("songs");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Discovery | null>(null);
  const [parentResults, setParentResults] = useState<Discovery | null>(null);
  const [remote, setRemote] = useState<SourcePlaylist | null>(null);
  const [activity, setActivity] = useState<keyof typeof activityLabels>("idle");
  const pending = activity !== "idle";
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const restoringFocus = useRef(false);
  const selected = new Set(editor.songs.map((song) => song.sourceId));
  useEffect(() => () => request.current?.abort(), []);

  function cancel() {
    request.current?.abort();
    setActivity("idle");
  }
  function changeOpen(value: boolean, details?: { reason?: string }) {
    setOpen(value);
    if (!value) {
      cancel();
      if (details?.reason === "escape-key" || details?.reason === "close-press") {
        restoringFocus.current = true;
        searchRef.current?.focus();
        restoringFocus.current = false;
      }
    }
  }
  function resetResults() {
    cancel();
    setResults(null);
    setParentResults(null);
    setRemote(null);
    setError(null);
  }

  async function discover(
    q: string,
    searchKind: "songs" | "playlists" | "playlist",
    playlist: SourcePlaylist | null = null
  ) {
    cancel();
    const controller = new AbortController();
    request.current = controller;
    const directLink = /^https?:\/\//i.test(q.trim());
    setActivity(
      searchKind === "playlist"
        ? "loading-playlist"
        : directLink
          ? "loading-song"
          : searchKind === "playlists"
            ? "searching-playlists"
            : "searching-songs"
    );
    setResults(null);
    setError(null);
    setRemote(playlist);
    setOpen(true);
    try {
      await Effect.runPromise(
        searchMusic(q, searchKind).pipe(
          Effect.match({ onFailure: (error) => setError(error.message), onSuccess: setResults })
        ),
        { signal: controller.signal }
      );
    } catch {
      if (!controller.signal.aborted) {
        setError(
          searchKind === "playlist"
            ? "Could not load the playlist."
            : directLink
              ? "Could not load the song."
              : "Could not search music."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setActivity("idle");
      }
    }
  }

  function search() {
    if (!query.trim()) {
      return;
    }
    setParentResults(null);
    void discover(query, /^https?:\/\//.test(query) && query.includes("list=") ? "playlist" : kind);
  }

  return (
    <Popover open={open} onOpenChange={changeOpen} modal={false}>
      <form
        className="shrink-0 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <Field>
          <InputGroup ref={anchor} className="h-10">
            <InputGroupInput
              ref={searchRef}
              aria-label="Search music or paste a YouTube link"
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls={open ? popupId : undefined}
              placeholder="Search or paste link"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                resetResults();
                setOpen(Boolean(event.target.value.trim()));
              }}
              onFocus={() => {
                if (query.trim() && !restoringFocus.current) {
                  setOpen(true);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  changeOpen(false, { reason: "escape-key" });
                }
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setOpen(true);
                  requestAnimationFrame(() =>
                    content.current
                      ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
                      ?.focus()
                  );
                }
              }}
            />
            <InputGroupAddon align="inline-end">
              <ToggleGroup
                aria-label="Search for"
                value={[kind]}
                onValueChange={(values) => {
                  const value = values[0];
                  if (value === "songs" || value === "playlists") {
                    setKind(value);
                    resetResults();
                    setOpen(Boolean(query.trim()));
                  }
                }}
                spacing={0}
                size="sm"
              >
                <ToggleGroupItem value="songs">Songs</ToggleGroupItem>
                <ToggleGroupItem value="playlists">Playlists</ToggleGroupItem>
              </ToggleGroup>
              <EditorHint label="Search" shortcut="Enter · / to focus">
                <InputGroupButton
                  type="submit"
                  size="icon-xs"
                  aria-label={pending ? activityLabels[activity] : "Search music"}
                  aria-haspopup="dialog"
                  aria-expanded={open}
                  aria-controls={open ? popupId : undefined}
                  disabled={!query.trim() || pending}
                >
                  {pending ? <Spinner aria-hidden="true" /> : <SearchIcon />}
                </InputGroupButton>
              </EditorHint>
            </InputGroupAddon>
          </InputGroup>
        </Field>
      </form>
      <PopoverContent
        id={popupId}
        ref={content}
        anchor={anchor}
        align="start"
        initialFocus={false}
        finalFocus={false}
        className="w-(--anchor-width) max-w-(--available-width) gap-0 p-0"
      >
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          {remote && (
            <EditorControl
              label="Back to playlist results"
              onClick={() => {
                cancel();
                setRemote(null);
                setResults(parentResults);
                setError(null);
              }}
            >
              <ArrowLeftIcon />
            </EditorControl>
          )}
          <PopoverTitle className="min-w-0 flex-1 truncate">
            {remote?.title ?? (kind === "playlists" ? "Find playlists" : "Find songs")}
          </PopoverTitle>
          <EditorControl
            label="Close search"
            shortcut="Esc"
            onClick={() => changeOpen(false, { reason: "close-press" })}
          >
            <XIcon />
          </EditorControl>
        </div>
        <div className="max-h-[min(20rem,40vh,var(--available-height))] overflow-y-auto p-2">
          {error ? (
            <FieldError>{error}</FieldError>
          ) : pending ? (
            <>
              <p
                role="status"
                className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"
              >
                <Spinner aria-hidden="true" />
                {activityLabels[activity]}
              </p>
              <div aria-hidden="true">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="flex items-center gap-3 p-2.5">
                    {activity !== "searching-playlists" && (
                      <Skeleton className="size-10 shrink-0" />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <Skeleton className={index % 2 ? "h-3.5 w-3/4" : "h-3.5 w-5/6"} />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                    <Skeleton className="size-7 shrink-0" />
                  </div>
                ))}
              </div>
            </>
          ) : !results ? (
            <p className="p-4 text-sm text-muted-foreground">
              Press Enter to search {kind}, or paste a YouTube link.
            </p>
          ) : (
            <>
              {results.songs.length > 1 && (
                <div className="flex justify-end pb-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy || results.songs.every((song) => selected.has(song.id))}
                    onClick={() => void mutate(addToPool(editor.id, results.songs))}
                  >
                    Add all to selection
                  </Button>
                </div>
              )}
              {results.playlists.map((playlist) => (
                <button
                  type="button"
                  className="editor-result"
                  key={playlist.id}
                  onClick={() => {
                    setParentResults(results);
                    void discover(playlist.url, "playlist", playlist);
                  }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{playlist.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {playlist.artist ?? "Playlist"}
                    </span>
                  </span>
                  <ChevronRightIcon className="size-4 shrink-0" />
                </button>
              ))}
              {results.songs.map((song) => (
                <div className="editor-result" key={song.id}>
                  <SongArtwork sourceId={song.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{song.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {song.artist ?? "Unknown artist"}
                      {song.durationMs ? ` · ${formatTime(song.durationMs / 1000)}` : ""}
                    </span>
                  </span>
                  {selected.has(song.id) ? (
                    <Badge variant="outline">
                      <CheckIcon data-icon="inline-start" />
                      Selected
                    </Badge>
                  ) : (
                    <EditorControl
                      label={`Add ${song.title} to selection`}
                      disabled={busy}
                      onClick={() => void mutate(addToPool(editor.id, [song]))}
                    >
                      <PlusIcon />
                    </EditorControl>
                  )}
                </div>
              ))}
              {!results.songs.length && !results.playlists.length && (
                <p className="p-4 text-sm text-muted-foreground">No results. Try another search.</p>
              )}
              {(remote || query.includes("list=")) && results.songs.length >= results.limit && (
                <p className="p-3 text-xs text-muted-foreground">
                  Showing the first {results.limit} songs.
                </p>
              )}
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
