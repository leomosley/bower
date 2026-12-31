import type { Fit, MotionProperty } from "@b0wer/contracts";
import { Segments } from "../../ui/segments.tsx";
import { FieldGrid, type Range, Section } from "./fields.tsx";
import { NumberField } from "./number-input.tsx";
import { ParamField } from "./param-field.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const motions: ReadonlyArray<{
  readonly property: MotionProperty;
  readonly name: string;
  readonly start: number;
  readonly range: Range;
}> = [
  {
    property: "opacity",
    name: "Opacity",
    start: 1,
    range: { min: 0, max: 1, step: 0.01, format: "percent" },
  },
  {
    property: "scale",
    name: "Scale",
    start: 1,
    range: { min: 0, max: 4, step: 0.01, format: "percent" },
  },
  {
    property: "rotation",
    name: "Rotation",
    start: 0,
    range: { min: -180, max: 180, step: 1, format: "degrees" },
  },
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
  { value: "cover", name: "Fill" },
  { value: "contain", name: "Show all" },
  { value: "fill", name: "Stretch" },
];

export function PositionSection({ editing: { clip, commit } }: { editing: ClipEditing }) {
  const { box, fit, kind } = clip;
  return (
    <Section title="Position">
      <FieldGrid>
        {boxFields.map(({ field, name }) => (
          <NumberField
            key={field}
            label={name}
            value={box[field]}
            onCommit={(value) => commit({ box: { ...box, [field]: value } })}
          />
        ))}
      </FieldGrid>
      {kind === "video" || kind === "image" ? (
        <Segments
          label="Fit"
          value={fit}
          options={fits}
          onChange={(next) => commit({ fit: next })}
        />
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
