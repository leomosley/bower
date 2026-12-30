import type { EditorState } from "@b0wer/contracts";
import {
  CopyPlus,
  Minus,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { useStore } from "../app/store.ts";
import { IconButton } from "../ui/icon-button.tsx";
import {
  addText,
  duplicateSelected,
  redo,
  removeSelected,
  splitClips,
  togglePlaying,
  undo,
} from "./actions.ts";
import { ExportMenu } from "./export-menu.tsx";
import { useSelected, useSession } from "./session.ts";
import { timeLabel } from "./time-label.ts";
import { limitZoom } from "./zoom.ts";

function Clock({ duration }: { duration: number }) {
  const { time } = useSession();
  const now = useStore(time, timeLabel);
  return (
    <span className="min-w-32 text-xs text-quiet tabular-nums">
      <span className="text-ink">{now}</span> / {timeLabel(duration)}
    </span>
  );
}

export function Toolbar({ editor: { composition, canUndo, canRedo } }: { editor: EditorState }) {
  const session = useSession();
  const hasSelection = useSelected().length > 0;
  const isPlaying = useStore(session.isPlaying, (value) => value);
  const isEmpty = composition.clips.length === 0;
  const zoomBy = (factor: number) => session.zoom.set((zoom) => limitZoom(zoom * factor));
  return (
    <div
      role="toolbar"
      aria-label="Editing tools"
      className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-y border-line px-3 py-1.5"
    >
      <div className="flex grow basis-full items-center gap-0.5 @editor:basis-0">
        <IconButton
          icon={Undo2}
          label="Undo"
          shortcut="Ctrl Z"
          disabled={!canUndo}
          onClick={() => undo(session)}
        />
        <IconButton
          icon={Redo2}
          label="Redo"
          shortcut="Ctrl Shift Z"
          disabled={!canRedo}
          onClick={() => redo(session)}
        />
        <span className="mx-1 h-4 w-px bg-line" />
        <IconButton icon={Type} label="Add text" onClick={() => addText(session)} />
        <IconButton
          icon={Scissors}
          label="Split at the playhead"
          shortcut="S"
          disabled={isEmpty}
          onClick={() => splitClips(session, composition)}
        />
        <IconButton
          icon={CopyPlus}
          label="Duplicate"
          shortcut="Ctrl D"
          disabled={!hasSelection}
          onClick={() => duplicateSelected(session)}
        />
        <IconButton
          icon={Trash2}
          label="Delete"
          shortcut="Delete"
          disabled={!hasSelection}
          onClick={() => removeSelected(session)}
        />
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          icon={isPlaying ? Pause : Play}
          label={isPlaying ? "Pause" : "Play"}
          shortcut="Space"
          disabled={isEmpty}
          onClick={() => togglePlaying(session, composition)}
        />
        <Clock duration={isEmpty ? 0 : composition.duration} />
      </div>
      <div className="flex flex-1 items-center justify-end gap-0.5">
        <IconButton icon={Minus} label="Zoom out" onClick={() => zoomBy(1 / 1.4)} />
        <IconButton icon={Plus} label="Zoom in" onClick={() => zoomBy(1.4)} />
        <span className="w-1" />
        <ExportMenu isEmpty={isEmpty} />
      </div>
    </div>
  );
}
