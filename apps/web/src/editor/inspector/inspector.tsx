import type { Clip, ClipKind, Composition } from "@b0wer/contracts";
import { Eye, EyeOff } from "lucide-react";
import { useStore } from "../../app/store.ts";
import { IconButton } from "../../ui/icon-button.tsx";
import { Segments } from "../../ui/segments.tsx";
import { type DetailsPanel, useSelected, useSession } from "../session.ts";
import { CanvasSection } from "./canvas-section.tsx";
import { EffectsSection } from "./effects-section.tsx";
import { MotionSection, PositionSection } from "./motion-section.tsx";
import { SoundSection } from "./sound-section.tsx";
import { TextSection } from "./text-section.tsx";
import { TimingSection } from "./timing-section.tsx";
import { type ClipEditing, useClipDraft } from "./use-clip-draft.ts";

const panelNames: Readonly<Record<DetailsPanel, string>> = {
  text: "Text",
  adjust: "Adjust",
  effects: "Effects",
  sound: "Sound",
};

const panelsFor: Readonly<Record<ClipKind, readonly [DetailsPanel, ...DetailsPanel[]]>> = {
  video: ["adjust", "effects", "sound"],
  image: ["adjust", "effects"],
  text: ["text", "adjust"],
  scene: ["adjust"],
  audio: ["sound"],
};

function PanelContents({ panel, editing }: { panel: DetailsPanel; editing: ClipEditing }) {
  const { kind, textStyle } = editing.clip;
  switch (panel) {
    case "text":
      return textStyle ? <TextSection editing={editing} style={textStyle} /> : null;
    case "adjust":
      return (
        <>
          <TimingSection editing={editing} />
          <PositionSection editing={editing} />
          <MotionSection editing={editing} />
        </>
      );
    case "effects":
      return <EffectsSection editing={editing} />;
    case "sound":
      return (
        <>
          {kind === "audio" ? <TimingSection editing={editing} /> : null}
          <SoundSection editing={editing} />
        </>
      );
  }
}

function ClipInspector({ saved }: { saved: Clip }) {
  const { panel } = useSession();
  const editing = useClipDraft(saved);
  const { kind, name, text, hidden } = editing.clip;
  const panels = panelsFor[kind];
  const wanted = useStore(panel, (value) => value);
  const shown = panels.includes(wanted) ? wanted : panels[0];
  return (
    <>
      <header className="sticky top-0 z-10 grid grid-cols-1 gap-2 bg-body px-3 pt-2 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 flex-1 truncate font-medium" title={name}>
            {text || name || kind}
          </h2>
          <IconButton
            icon={hidden ? EyeOff : Eye}
            size="tiny"
            label={hidden ? "Show this clip" : "Hide this clip"}
            className={hidden ? "bg-selected text-accent-ink" : "text-quiet"}
            onClick={() => editing.commit({ hidden: !hidden })}
          />
        </div>
        {panels.length > 1 ? (
          <Segments
            label="Details to show"
            value={shown}
            options={panels.map((value) => ({ value, name: panelNames[value] }))}
            onChange={(next) => panel.set(() => next)}
          />
        ) : null}
      </header>
      <div className="grid grid-cols-1 gap-4 px-3 pb-5">
        <PanelContents panel={shown} editing={editing} />
      </div>
    </>
  );
}

function Contents({ composition }: { composition: Composition }) {
  const selected = useSelected();
  const clips = composition.clips.filter(({ id }) => selected.includes(id));
  const [clip, ...others] = clips;
  if (!clip) {
    return (
      <div className="p-3">
        <CanvasSection composition={composition} />
      </div>
    );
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
      className="h-1/2 shrink-0 overflow-x-hidden overflow-y-auto border-t border-line [scrollbar-width:thin] @editor:h-auto @editor:w-70 @editor:border-t-0 @editor:border-l"
    >
      <Contents composition={composition} />
    </aside>
  );
}
