import { FieldGrid, Section } from "./fields.tsx";
import { NumberField } from "./number-input.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

export function TimingSection({ editing: { clip, commit } }: { editing: ClipEditing }) {
  const { start, duration, rate, kind } = clip;
  const hasSource = kind === "video" || kind === "audio";
  return (
    <Section title="Timing">
      <FieldGrid columns={hasSource ? 3 : 2}>
        <NumberField
          label="Start"
          value={start}
          min={0}
          step={0.1}
          format="seconds"
          onCommit={(value) => commit({ start: value })}
        />
        <NumberField
          label="Length"
          value={duration}
          min={0.05}
          step={0.1}
          format="seconds"
          onCommit={(value) => commit({ duration: value })}
        />
        {hasSource ? (
          <NumberField
            label="Speed"
            value={rate}
            min={0.1}
            max={5}
            step={0.1}
            format="times"
            onCommit={(value) => commit({ rate: value })}
          />
        ) : null}
      </FieldGrid>
    </Section>
  );
}
