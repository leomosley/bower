import { ImageIcon, Music2Icon, XIcon } from "lucide-react";
import { EditorControl } from "~/components/editor-control";
import { removeFromTrack, type Editor } from "~/lib/editor-api";
import type { EditorMutation } from "~/components/editor-media";
import { formatTime, type TimelineSlot } from "~/lib/timeline";

export function EditorTimeline({
  editor,
  slots,
  time,
  duration,
  seek,
  mutate,
  busy,
  showVisuals,
}: {
  editor: Editor;
  slots: readonly TimelineSlot[];
  time: number;
  duration: number;
  seek: (time: number) => void;
  mutate: EditorMutation;
  busy: boolean;
  showVisuals: () => void;
}) {
  const width = Math.max(640, Math.min(20_000, duration * 1.5));
  return (
    <section className="editor-timeline" aria-label="Playlist timeline">
      <div className="editor-timeline-heading">
        <span>Timeline</span>
        <span>
          {slots.length} {slots.length === 1 ? "song" : "songs"} · {formatTime(duration)}
        </span>
      </div>
      <div className="editor-track-layout">
        <div className="editor-track-labels" aria-hidden="true">
          <span />
          <span>
            <Music2Icon />
            Audio
          </span>
          <span>
            <ImageIcon />
            Video
          </span>
        </div>
        <div className="editor-track-scroll">
          <div className="editor-track-rail" style={{ width: `max(100%, ${width}px)` }}>
            <div
              className="editor-ruler"
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                seek(((event.clientX - rect.left) / rect.width) * duration);
              }}
            >
              {Array.from({ length: 9 }, (_, index) => (
                <span key={index} style={{ left: `${(index / 8) * 100}%` }}>
                  {formatTime((duration / 8) * index)}
                </span>
              ))}
            </div>
            <div className="editor-audio-track" aria-label="Audio track">
              {slots.map((slot) => (
                <div
                  key={slot.position}
                  className="editor-audio-clip"
                  data-current={time >= slot.start && time < slot.end}
                  style={{ width: `${((slot.end - slot.start) / duration) * 100}%` }}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => seek(slot.start)}
                    title={slot.song.title}
                    aria-label={`Seek to ${slot.song.title}`}
                  >
                    <span className="block truncate text-xs font-medium">{slot.song.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatTime(slot.end - slot.start)}
                    </span>
                  </button>
                  <EditorControl
                    label={`Remove ${slot.song.title} from audio track`}
                    disabled={busy}
                    onClick={() => void mutate(removeFromTrack(editor.id, slot.position))}
                  >
                    <XIcon />
                  </EditorControl>
                </div>
              ))}
              {!slots.length && (
                <span className="p-4 text-xs text-muted-foreground">
                  Add songs from the selection pool to build your audio track.
                </span>
              )}
            </div>
            <div className="editor-video-track" aria-label="Video track">
              <button type="button" className="editor-image-clip" onClick={showVisuals}>
                {editor.visual ? (
                  <>
                    <img src={editor.visual.url} alt="" />
                    <span className="truncate">{editor.visual.name}</span>
                    <span className="ml-auto shrink-0 text-muted-foreground">Full duration</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="size-4" />
                    <span>Choose an image in Visuals</span>
                  </>
                )}
              </button>
            </div>
            {duration > 0 && (
              <div
                className="editor-playhead"
                style={{ left: `${(time / duration) * 100}%` }}
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
