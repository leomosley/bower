import type { Clip, Composition } from "@b0wer/contracts";
import { useSelected } from "../session.ts";
import { CanvasSection } from "./canvas-section.tsx";
import { EffectsSection } from "./effects-section.tsx";
import { MotionSection, PositionSection } from "./motion-section.tsx";
import { SoundSection, TimingSection } from "./sound-section.tsx";
import { TextSection } from "./text-section.tsx";
import { useClipDraft } from "./use-clip-draft.ts";

function ClipInspector({ saved }: { saved: Clip }) {
  const editing = useClipDraft(saved);
  const { kind, name, muted, textStyle } = editing.clip;
  const isVisual = kind !== "audio";
  const hasSound = kind === "audio" || (kind === "video" && !muted);
  return (
    <>
      <h2 className="truncate border-b border-line px-3 py-2.5 text-xs text-quiet">
        {name || kind}
      </h2>
      {textStyle ? <TextSection editing={editing} style={textStyle} /> : null}
      <TimingSection editing={editing} />
      {isVisual ? <PositionSection editing={editing} /> : null}
      {isVisual ? <MotionSection editing={editing} /> : null}
      {isVisual ? <EffectsSection editing={editing} /> : null}
      {hasSound || kind === "video" ? <SoundSection editing={editing} /> : null}
    </>
  );
}

function Contents({ composition }: { composition: Composition }) {
  const selected = useSelected();
  const clips = composition.clips.filter(({ id }) => selected.includes(id));
  const [clip, ...others] = clips;
  if (!clip) {
    return <CanvasSection composition={composition} />;
  }
  return others.length === 0 ? (
    <ClipInspector key={clip.id} saved={clip} />
  ) : (
    <p className="p-3 text-quiet">{clips.length} clips selected</p>
  );
}

export function Inspector({ composition }: { composition: Composition }) {
  return (
    <aside
      aria-label="Details"
      className="h-2/5 shrink-0 overflow-x-hidden overflow-y-auto border-t border-line @editor:h-auto @editor:w-70 @editor:border-t-0 @editor:border-l"
    >
      <Contents composition={composition} />
    </aside>
  );
}
