import type { TextStyle } from "@b0wer/contracts";
import { useState } from "react";
import { useShell } from "../../app/shell.ts";
import { ColorInput, Field, inputClasses, NumberInput, Section, SelectInput } from "./fields.tsx";
import { PresetMenu } from "./preset-menu.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const fonts = ["Host Grotesk", "Instrument Serif", "Anton", "Space Mono", "Caveat"];
const weights = [300, 400, 500, 600, 700, 800];
const aligns: ReadonlyArray<{ readonly value: TextStyle["align"]; readonly name: string }> = [
  { value: "left", name: "Left" },
  { value: "center", name: "Centre" },
  { value: "right", name: "Right" },
];

const asOptions = (values: ReadonlyArray<string>) =>
  values.map((value) => ({ value, name: value }));

export function TextSection({
  editing: { clip, change, commit },
  style,
}: {
  editing: ClipEditing;
  style: TextStyle;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const allPresets = useShell(({ presets }) => presets);
  const presets = allPresets.filter(({ content }) => content._tag === "Text");
  const restyle = (part: Partial<TextStyle>) => commit({ textStyle: { ...style, ...part } });
  const fontNames = fonts.includes(style.fontFamily) ? fonts : [style.fontFamily, ...fonts];
  const weightNames = [...new Set([...weights, style.fontWeight])].map(String);
  return (
    <Section
      title="Text"
      actions={
        <PresetMenu
          label="Text presets"
          presets={presets}
          content={{ _tag: "Text", style }}
          onApply={({ content }) =>
            content._tag === "Text" ? commit({ textStyle: content.style }) : undefined
          }
        />
      }
    >
      <textarea
        aria-label="Text"
        rows={2}
        value={typed ?? clip.text ?? ""}
        onFocus={() => setTyped(clip.text ?? "")}
        onChange={({ target }) => {
          setTyped(target.value);
          change({ text: target.value });
        }}
        onBlur={() => {
          if (typed !== null) {
            commit({ text: typed });
          }
          setTyped(null);
        }}
        className={`${inputClasses} field-sizing-content h-auto max-h-40 resize-none py-1.5`}
      />
      <Field label="Font">
        <SelectInput
          label="Font"
          value={style.fontFamily}
          options={asOptions(fontNames)}
          onChange={(fontFamily) => restyle({ fontFamily })}
        />
      </Field>
      <Field label="Size">
        <NumberInput
          label="Size"
          value={style.fontSize}
          min={4}
          onCommit={(fontSize) => restyle({ fontSize })}
        />
        <SelectInput
          label="Weight"
          value={String(style.fontWeight)}
          options={asOptions(weightNames)}
          onChange={(fontWeight) => restyle({ fontWeight: Number(fontWeight) })}
        />
      </Field>
      <Field label="Align">
        <SelectInput
          label="Align"
          value={style.align}
          options={aligns}
          onChange={(align) => restyle({ align })}
        />
      </Field>
      <Field label="Colour">
        <ColorInput
          label="Colour"
          value={style.color}
          onChange={(color) => change({ textStyle: { ...style, color } })}
          onCommit={(color) => restyle({ color })}
        />
      </Field>
    </Section>
  );
}
