import { useRef, type RefObject } from "react";
import { Effect } from "effect";
import { ImagePlusIcon, Music2Icon, PlusIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "~/components/ui/empty";
import { EditorControl, EditorHint } from "~/components/editor-control";
import { MusicSearch } from "~/components/music-search";
import { SongArtwork } from "~/components/song-artwork";
import {
  addToTrack,
  removeVisual,
  retryDownload,
  uploadVisual,
  type Editor,
} from "~/lib/editor-api";
import { formatTime } from "~/lib/timeline";

export type EditorMutation = (
  operation: Effect.Effect<Editor, { message: string }>
) => Promise<void>;

export function EditorMedia({
  editor,
  mutate,
  busy,
  tab,
  setTab,
  searchRef,
}: {
  editor: Editor;
  mutate: EditorMutation;
  busy: boolean;
  tab: string;
  setTab: (tab: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const imageInput = useRef<HTMLInputElement>(null);
  const used = new Set(editor.slots.map((slot) => slot.songId));
  return (
    <section className="editor-media" aria-label="Media selector">
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(String(value))}
        className="h-full min-h-0 gap-0"
      >
        <div className="editor-panel-heading">
          <TabsList variant="line">
            <EditorHint label="Songs" shortcut="1">
              <TabsTrigger value="songs" aria-keyshortcuts="1">
                Songs
              </TabsTrigger>
            </EditorHint>
            <EditorHint label="Visuals" shortcut="2">
              <TabsTrigger value="visuals" aria-keyshortcuts="2">
                Visuals
              </TabsTrigger>
            </EditorHint>
          </TabsList>
          <span className="text-xs text-muted-foreground">
            {tab === "songs"
              ? `${editor.songs.length} selected · ${editor.slots.length} used`
              : "One image"}
          </span>
        </div>
        <TabsContent value="songs" className="min-h-0 overflow-hidden">
          <div className="flex h-full min-h-0 flex-col">
            <MusicSearch editor={editor} mutate={mutate} busy={busy} searchRef={searchRef} />
            <div className="px-5 pb-2 text-xs text-muted-foreground">Your selection</div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Selected songs">
              {editor.songs.map((song) => (
                <div className="editor-result" key={song.id}>
                  <SongArtwork sourceId={song.sourceId} artworkUrl={song.artworkUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{song.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {song.artist ?? "Unknown artist"}
                      {song.durationMs ? ` · ${formatTime(song.durationMs / 1000)}` : ""}
                    </span>
                    {song.error && (
                      <span className="mt-1 block text-xs break-words text-destructive">
                        {song.error}
                      </span>
                    )}
                  </span>
                  {used.has(song.id) && <Badge variant="outline">In track</Badge>}
                  {song.status === "ready" ? (
                    <EditorControl
                      label={`Append ${song.title} to audio track`}
                      disabled={busy}
                      onClick={() => void mutate(addToTrack(editor.id, song.id))}
                    >
                      <PlusIcon />
                    </EditorControl>
                  ) : song.status === "failed" ? (
                    <EditorControl
                      label="Retry download"
                      disabled={busy}
                      onClick={() => void mutate(retryDownload(editor.id, song.id))}
                    >
                      <RotateCcwIcon />
                    </EditorControl>
                  ) : (
                    <Badge variant="secondary">
                      {song.status === "downloading" ? "Downloading" : "Queued"}
                    </Badge>
                  )}
                </div>
              ))}
              {!editor.songs.length && (
                <MediaEmpty
                  title="Build your selection"
                  description="Find songs or explore a playlist. Selected music downloads here before you add it to the audio track."
                />
              )}
            </div>
          </div>
        </TabsContent>
        <TabsContent value="visuals" className="min-h-0 overflow-y-auto p-4">
          <input
            ref={imageInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label="Choose a playlist image"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void mutate(uploadVisual(editor.id, file));
              }
              event.target.value = "";
            }}
          />
          {editor.visual ? (
            <div className="flex flex-col gap-3">
              <img
                src={editor.visual.url}
                alt={editor.visual.name}
                className="aspect-video w-full rounded-lg object-contain"
              />
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm">{editor.visual.name}</span>
                <EditorControl
                  label="Remove image"
                  disabled={busy}
                  onClick={() => void mutate(removeVisual(editor.id))}
                >
                  <XIcon />
                </EditorControl>
              </div>
            </div>
          ) : (
            <MediaEmpty
              title="One image, the whole playlist"
              description="Choose a PNG, JPEG or WebP image. It will stay on screen for the full audio track."
            />
          )}
          <Button
            variant="secondary"
            className="mt-4 w-full"
            disabled={busy}
            onClick={() => imageInput.current?.click()}
          >
            <ImagePlusIcon data-icon="inline-start" />
            {editor.visual ? "Replace image" : "Choose image"}
          </Button>
        </TabsContent>
      </Tabs>
    </section>
  );
}

export function MediaEmpty({ title, description }: { title: string; description: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Music2Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
