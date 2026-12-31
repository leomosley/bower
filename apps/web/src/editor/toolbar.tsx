import type { Composition, EditorState } from "@b0wer/contracts";
import {
  CopyPlus,
  MoveHorizontal,
  Pause,
  Play,
  Redo2,
  Scissors,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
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
import { limitZoom, zoomToFit } from "./zoom.ts";

function Now() {
  const now = useStore(useSession().time, timeLabel);
  return <span className="w-18 text-right text-xs tabular-nums">{now}</span>;
}

function Transport({ composition, isEmpty }: { composition: Composition; isEmpty: boolean }) {
  const session = useSession();
  const isPlaying = useStore(session.isPlaying, (value) => value);
  return (
    <div className="flex items-center gap-2">
      <Now />
      <IconButton
        icon={isPlaying ? Pause : Play}
        label={isPlaying ? "Pause" : "Play"}
        shortcut="Space"
        disabled={isEmpty}
        onClick={() => togglePlaying(session, composition)}
        className="rounded-full bg-field [&_svg]:fill-current"
      />
      <span className="w-18 text-xs text-quiet tabular-nums">
        {timeLabel(isEmpty ? 0 : composition.duration)}
      </span>
    </div>
  );
}

export function Toolbar({ editor: { composition, canUndo, canRedo } }: { editor: EditorState }) {
  const session = useSession();
  const hasSelection = useSelected().length > 0;
  const isEmpty = composition.clips.length === 0;
  const zoomBy = (factor: number) => session.zoom.set((zoom) => limitZoom(zoom * factor));
  return (
    <div
      role="toolbar"
      aria-label="Editing tools"
      className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-y-1 px-2 py-1 @editor:grid-cols-[1fr_auto_1fr]"
    >
      <div className="flex items-center gap-0.5">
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
      <div className="order-first col-span-2 justify-self-center @editor:order-none @editor:col-span-1">
        <Transport composition={composition} isEmpty={isEmpty} />
      </div>
      <div className="flex items-center justify-end gap-0.5">
        <IconButton icon={ZoomOut} label="Zoom out" onClick={() => zoomBy(1 / 1.4)} />
        <IconButton icon={ZoomIn} label="Zoom in" onClick={() => zoomBy(1.4)} />
        <IconButton
          icon={MoveHorizontal}
          label="Show the whole edit"
          disabled={isEmpty}
          onClick={() => zoomToFit(session, composition.duration)}
        />
        <span className="w-1.5" />
        <ExportMenu isEmpty={isEmpty} />
      </div>
    </div>
  );
}
