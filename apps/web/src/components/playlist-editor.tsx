import { useEffect, useMemo, useRef, useState } from "react";
import { Effect, Schedule } from "effect";
import {
  PauseIcon,
  PlayIcon,
  SkipBackIcon,
  SkipForwardIcon,
  RewindIcon,
  FastForwardIcon,
  Volume2Icon,
  VolumeXIcon,
  ImageIcon,
} from "lucide-react";
import { EditorControl, EditorHint } from "~/components/editor-control";
import { EditorMedia, MediaEmpty, type EditorMutation } from "~/components/editor-media";
import { EditorTimeline } from "~/components/editor-timeline";
import { FieldError } from "~/components/ui/field";
import { Button } from "~/components/ui/button";
import { Slider } from "~/components/ui/slider";
import { useWorkspace } from "~/components/workspace";
import { usePlaylistPlayer } from "~/hooks/use-playlist-player";
import { getEditor, type Editor } from "~/lib/editor-api";
import { formatTime, timelineSlots } from "~/lib/timeline";

export function PlaylistEditor({ id }: { id: string }) {
  const workspace = useWorkspace();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState("songs");
  const searchRef = useRef<HTMLInputElement>(null);
  const mutationInFlight = useRef(false);
  const version = useRef(0);
  const mounted = useRef(true);
  const pendingDownloads =
    editor?.songs.some((song) => song.status === "queued" || song.status === "downloading") ??
    false;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const load = Effect.gen(function* () {
      if (mutationInFlight.current) {
        return;
      }
      const revision = version.current;
      yield* getEditor(id).pipe(
        Effect.match({
          onSuccess: (data) => {
            if (version.current === revision) {
              setEditor(data);
            }
          },
          onFailure: (error) => setError(error.message),
        })
      );
    });
    void Effect.runPromise(
      pendingDownloads ? load.pipe(Effect.repeat(Schedule.spaced("2 seconds"))) : load,
      { signal: controller.signal }
    ).catch(() => undefined);
    return () => controller.abort();
  }, [id, attempt, pendingDownloads]);

  const mutate: EditorMutation = async (operation) => {
    if (mutationInFlight.current) {
      return;
    }
    mutationInFlight.current = true;
    workspace.setPlaylistWorking({ id, working: true });
    version.current++;
    setBusy(true);
    setError(null);
    try {
      await Effect.runPromise(
        operation.pipe(
          Effect.match({
            onSuccess: (data) => {
              if (mounted.current) {
                setEditor(data);
                workspace.refreshPlaylists();
              }
            },
            onFailure: (error) => {
              if (mounted.current) {
                setError(error.message);
              }
            },
          })
        )
      );
    } catch {
      if (mounted.current) {
        setError("Could not save the change. Please try again.");
      }
    } finally {
      mutationInFlight.current = false;
      workspace.setPlaylistWorking({ id, working: false });
      version.current++;
      if (mounted.current) {
        setBusy(false);
      }
    }
  };

  const slots = useMemo(() => (editor ? timelineSlots(editor) : []), [editor]);
  const player = usePlaylistPlayer(slots);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target.closest(
          "input, textarea, select, [contenteditable=true], [role=slider], [role=dialog]"
        )
      ) {
        return;
      }
      if ((event.key === " " || event.key === "Enter") && target.closest("button, a, [role=tab]")) {
        return;
      }
      switch (event.key.toLowerCase()) {
        case " ":
        case "k":
          event.preventDefault();
          player.toggle();
          break;
        case "arrowleft":
          event.preventDefault();
          if (event.shiftKey) {
            player.previous();
          } else {
            player.seek(player.time - 5);
          }
          break;
        case "arrowright":
          event.preventDefault();
          if (event.shiftKey) {
            player.next();
          } else {
            player.seek(player.time + 5);
          }
          break;
        case "j":
          event.preventDefault();
          player.seek(player.time - 10);
          break;
        case "l":
          event.preventDefault();
          player.seek(player.time + 10);
          break;
        case "home":
          event.preventDefault();
          player.seek(0);
          break;
        case "end":
          event.preventDefault();
          player.seek(player.duration);
          break;
        case "m":
          event.preventDefault();
          player.toggleMute();
          break;
        case "/":
          event.preventDefault();
          setTab("songs");
          requestAnimationFrame(() => searchRef.current?.focus());
          break;
        case "1":
          event.preventDefault();
          setTab("songs");
          break;
        case "2":
          event.preventDefault();
          setTab("visuals");
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player]);

  if (!editor) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6">
        {error ? (
          <>
            <FieldError>{error}</FieldError>
            <Button
              variant="outline"
              onClick={() => {
                setError(null);
                setAttempt((value) => value + 1);
              }}
            >
              Try again
            </Button>
          </>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            Loading playlist…
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="playlist-editor">
      <header className="editor-header">
        <h1 className="truncate text-sm font-medium">{editor.name}</h1>
        <span className="shrink-0 text-xs text-muted-foreground" role="status">
          {busy ? "Saving…" : pendingDownloads ? "Downloading music…" : "Saved"}
        </span>
      </header>
      {error && (
        <div className="flex items-center gap-2 px-4 py-2">
          <FieldError>{error}</FieldError>
          <Button variant="ghost" size="sm" onClick={() => setError(null)}>
            Dismiss
          </Button>
        </div>
      )}
      <div className="editor-upper">
        <EditorMedia
          editor={editor}
          mutate={mutate}
          busy={busy}
          tab={tab}
          setTab={setTab}
          searchRef={searchRef}
        />
        <section className="editor-preview" aria-label="Video preview">
          <div className="editor-panel-heading">
            <span>Preview</span>
            <span className="text-xs text-muted-foreground">16:9</span>
          </div>
          <div className="editor-preview-stage">
            <div className="editor-preview-frame">
              {editor.visual ? (
                <img src={editor.visual.url} alt={editor.visual.name} />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
                  <ImageIcon className="size-8" />
                  <p className="text-xs">Choose an image in Visuals</p>
                </div>
              )}
            </div>
          </div>
          <div className="editor-transport">
            <p className="truncate text-center text-xs text-muted-foreground">
              {player.active?.song.title ?? "Add a song to the audio track"}
            </p>
            <div className="flex items-center gap-3">
              <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {formatTime(player.time)}
              </span>
              <EditorHint label="Seek" shortcut="← / → · J / L · Home / End">
                <span className="min-w-0 flex-1">
                  <Slider
                    aria-label="Preview playhead"
                    value={[player.time]}
                    min={0}
                    max={player.duration || 1}
                    step={0.1}
                    disabled={!player.duration}
                    onValueChange={(value) => player.seek(Array.isArray(value) ? value[0]! : value)}
                  />
                </span>
              </EditorHint>
              <span className="w-14 shrink-0 text-xs tabular-nums text-muted-foreground">
                {formatTime(player.duration)}
              </span>
            </div>
            <div
              className="flex items-center justify-center gap-2"
              role="toolbar"
              aria-label="Playback controls"
            >
              <EditorControl
                label="Previous song"
                shortcut="Shift + ←"
                disabled={!slots.length}
                onClick={player.previous}
              >
                <SkipBackIcon />
              </EditorControl>
              <EditorControl
                label="Back 5 seconds"
                shortcut="←"
                disabled={!slots.length}
                onClick={() => player.seek(player.time - 5)}
              >
                <RewindIcon />
              </EditorControl>
              <EditorControl
                label={player.playing ? "Pause" : "Play"}
                shortcut="Space / K"
                disabled={!slots.length}
                variant="secondary"
                size="icon"
                onClick={player.toggle}
              >
                {player.playing ? <PauseIcon /> : <PlayIcon />}
              </EditorControl>
              <EditorControl
                label="Forward 5 seconds"
                shortcut="→"
                disabled={!slots.length}
                onClick={() => player.seek(player.time + 5)}
              >
                <FastForwardIcon />
              </EditorControl>
              <EditorControl
                label="Next song"
                shortcut="Shift + →"
                disabled={!slots.length}
                onClick={player.next}
              >
                <SkipForwardIcon />
              </EditorControl>
              <EditorControl
                label={player.muted ? "Unmute" : "Mute"}
                shortcut="M"
                onClick={player.toggleMute}
              >
                {player.muted ? <VolumeXIcon /> : <Volume2Icon />}
              </EditorControl>
            </div>
            {player.error && <FieldError>{player.error}</FieldError>}
          </div>
          <audio ref={player.audio} {...player.audioProps} />
        </section>
      </div>
      <EditorTimeline
        editor={editor}
        slots={slots}
        time={player.time}
        duration={player.duration}
        seek={player.seek}
        mutate={mutate}
        busy={busy}
        showVisuals={() => setTab("visuals")}
      />
    </div>
  );
}

export function NoPlaylistSelected() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <MediaEmpty
        title="Choose a playlist"
        description="Open a playlist from the sidebar, or create one to start adding music and an image."
      />
    </div>
  );
}
