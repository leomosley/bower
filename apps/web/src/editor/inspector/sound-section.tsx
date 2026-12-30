import { Toggle } from "../../ui/toggle.tsx";
import { Field, NumberInput, RangeInput, Section } from "./fields.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const volumeRange = { min: 0, max: 2, step: 0.01 };

export function SoundSection({ editing: { clip, change, commit } }: { editing: ClipEditing }) {
  const { volume, fadeIn, fadeOut, muted, duration, kind } = clip;
  return (
    <Section title="Sound">
      <Field label="Volume">
        <RangeInput
          label="Volume"
          value={volume}
          range={volumeRange}
          onChange={(value) => change({ volume: value })}
          onCommit={(value) => commit({ volume: value })}
        />
      </Field>
      <Field label="Fade in">
        <NumberInput
          label="Fade in"
          value={fadeIn}
          min={0}
          max={duration}
          step={0.1}
          onCommit={(value) => commit({ fadeIn: value })}
        />
      </Field>
      <Field label="Fade out">
        <NumberInput
          label="Fade out"
          value={fadeOut}
          min={0}
          max={duration}
          step={0.1}
          onCommit={(value) => commit({ fadeOut: value })}
        />
      </Field>
      {kind === "video" ? (
        <Field label="Muted">
          <Toggle label="Muted" checked={muted} onChange={(next) => commit({ muted: next })} />
        </Field>
      ) : null}
    </Section>
  );
}

export function TimingSection({ editing: { clip, commit } }: { editing: ClipEditing }) {
  const { start, duration, rate, hidden, kind } = clip;
  const hasSource = kind === "video" || kind === "audio";
  return (
    <Section title="Timing">
      <Field label="Starts at">
        <NumberInput
          label="Starts at"
          value={start}
          min={0}
          step={0.1}
          onCommit={(value) => commit({ start: value })}
        />
      </Field>
      <Field label="Lasts">
        <NumberInput
          label="Lasts"
          value={duration}
          min={0.05}
          step={0.1}
          onCommit={(value) => commit({ duration: value })}
        />
      </Field>
      {hasSource ? (
        <Field label="Speed">
          <NumberInput
            label="Speed"
            value={rate}
            min={0.1}
            max={5}
            step={0.1}
            onCommit={(value) => commit({ rate: value })}
          />
        </Field>
      ) : null}
      <Field label="Hidden">
        <Toggle label="Hidden" checked={hidden} onChange={(next) => commit({ hidden: next })} />
      </Field>
    </Section>
  );
}
