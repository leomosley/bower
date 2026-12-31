import type { TextStyle } from "@b0wer/contracts";
import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import { useState } from "react";
import { useShell } from "../../app/shell.ts";
import { Segments } from "../../ui/segments.tsx";
import { ColorInput, Field, FieldGrid, inputClasses, Section, SelectInput } from "./fields.tsx";
import { NumberField } from "./number-input.tsx";
import { PresetMenu } from "./preset-menu.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const fonts = ["Host Grotesk", "Instrument Serif", "Anton", "Space Mono", "Caveat"];
const weightNames: Readonly<Record<number, string>> = {
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Heavy",
};
const aligns = [
  { value: "left", name: "Left", icon: AlignLeft },
  { value: "center", name: "Centre", icon: AlignCenter },
  { value: "right", name: "Right", icon: AlignRight },
] as const;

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
  const weights = [...new Set([...Object.keys(weightNames).map(Number), style.fontWeight])];
  const weightOptions = weights.map((weight) => ({
    value: String(weight),
    name: weightNames[weight] ?? String(weight),
  }));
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
      <SelectInput
        label="Font"
        value={style.fontFamily}
        options={asOptions(fontNames)}
        onChange={(fontFamily) => restyle({ fontFamily })}
      />
      <FieldGrid>
        <NumberField
          label="Size"
          value={style.fontSize}
          min={4}
          onCommit={(fontSize) => restyle({ fontSize })}
        />
        <SelectInput
          label="Weight"
          value={String(style.fontWeight)}
          options={weightOptions}
          onChange={(fontWeight) => restyle({ fontWeight: Number(fontWeight) })}
        />
        <Segments
          label="Align"
          value={style.align}
          options={aligns}
          onChange={(align) => restyle({ align })}
        />
        <Field label="Colour">
          <ColorInput
            label="Colour"
            value={style.color}
            onChange={(color) => change({ textStyle: { ...style, color } })}
            onCommit={(color) => restyle({ color })}
          />
        </Field>
      </FieldGrid>
    </Section>
  );
}
