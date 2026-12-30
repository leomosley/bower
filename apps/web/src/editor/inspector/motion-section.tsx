import type { Fit, MotionProperty } from "@b0wer/contracts";
import { Field, NumberInput, type Range, Section, SelectInput } from "./fields.tsx";
import { ParamField } from "./param-field.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const motions: ReadonlyArray<{
  readonly property: MotionProperty;
  readonly name: string;
  readonly start: number;
  readonly range: Range;
}> = [
  { property: "opacity", name: "Opacity", start: 1, range: { min: 0, max: 1, step: 0.01 } },
  { property: "scale", name: "Scale", start: 1, range: { min: 0, max: 4, step: 0.01 } },
  { property: "rotation", name: "Rotation", start: 0, range: { min: -180, max: 180, step: 1 } },
  { property: "x", name: "Move across", start: 0, range: { min: -2000, max: 2000, step: 1 } },
  { property: "y", name: "Move down", start: 0, range: { min: -2000, max: 2000, step: 1 } },
];

const boxFields = [
  { field: "x", name: "Left" },
  { field: "y", name: "Top" },
  { field: "width", name: "Width" },
  { field: "height", name: "Height" },
] as const;

const fits: ReadonlyArray<{ readonly value: Fit; readonly name: string }> = [
  { value: "cover", name: "Fill the box" },
  { value: "contain", name: "Show all of it" },
  { value: "fill", name: "Stretch" },
];

export function PositionSection({ editing: { clip, commit } }: { editing: ClipEditing }) {
  const { box, fit, kind } = clip;
  return (
    <Section title="Position">
      <div className="grid grid-cols-2 gap-2">
        {boxFields.map(({ field, name }) => (
          <label key={field} className="grid grid-cols-[2.75rem_1fr] items-center gap-1 text-xs">
            <span className="text-quiet">{name}</span>
            <NumberInput
              label={name}
              value={box[field]}
              onCommit={(value) => commit({ box: { ...box, [field]: value } })}
            />
          </label>
        ))}
      </div>
      {kind === "video" || kind === "image" ? (
        <Field label="Fit">
          <SelectInput
            label="Fit"
            value={fit}
            options={fits}
            onChange={(next) => commit({ fit: next })}
          />
        </Field>
      ) : null}
    </Section>
  );
}

export function MotionSection({ editing: { clip, change, commit } }: { editing: ClipEditing }) {
  const { motion } = clip;
  return (
    <Section title="Motion">
      {motions.map(({ property, name, start, range }) => (
        <ParamField
          key={property}
          label={name}
          param={motion[property] ?? start}
          range={range}
          clip={clip}
          onChange={(param) => change({ motion: { ...motion, [property]: param } })}
          onCommit={(param) => commit({ motion: { ...motion, [property]: param } })}
        />
      ))}
    </Section>
  );
}
