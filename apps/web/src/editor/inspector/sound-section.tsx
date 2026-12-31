import { Toggle } from "../../ui/toggle.tsx";
import { Field, FieldGrid, type Range, RangeInput, Section } from "./fields.tsx";
import { NumberField } from "./number-input.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const volumeRange: Range = { min: 0, max: 2, step: 0.01, format: "percent" };

export function SoundSection({ editing: { clip, change, commit } }: { editing: ClipEditing }) {
  const { volume, fadeIn, fadeOut, muted, duration, kind } = clip;
  return (
    <Section title="Sound">
      <RangeInput
        label="Volume"
        value={volume}
        range={volumeRange}
        onChange={(value) => change({ volume: value })}
        onCommit={(value) => commit({ volume: value })}
      />
      <FieldGrid>
        <NumberField
          label="Fade in"
          value={fadeIn}
          min={0}
          max={duration}
          step={0.1}
          format="seconds"
          onCommit={(value) => commit({ fadeIn: value })}
        />
        <NumberField
          label="Fade out"
          value={fadeOut}
          min={0}
          max={duration}
          step={0.1}
          format="seconds"
          onCommit={(value) => commit({ fadeOut: value })}
        />
      </FieldGrid>
      {kind === "video" ? (
        <Field label="Muted">
          <Toggle label="Muted" checked={muted} onChange={(next) => commit({ muted: next })} />
        </Field>
      ) : null}
    </Section>
  );
}
