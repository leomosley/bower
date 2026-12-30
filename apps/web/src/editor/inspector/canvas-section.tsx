import type { Composition } from "@b0wer/contracts";
import { useSession } from "../session.ts";
import { Field, NumberInput, Section } from "./fields.tsx";

const shapes = [
  { name: "9:16", width: 1080, height: 1920 },
  { name: "4:5", width: 1080, height: 1350 },
  { name: "1:1", width: 1080, height: 1080 },
  { name: "16:9", width: 1920, height: 1080 },
] as const;

export function CanvasSection({ composition: { width, height } }: { composition: Composition }) {
  const session = useSession();
  const resize = (size: { readonly width: number; readonly height: number }) =>
    session.edit({ _tag: "SetCanvas", width: size.width, height: size.height });
  return (
    <Section title="Picture size">
      <div className="grid grid-cols-4 gap-1">
        {shapes.map((shape) => (
          <button
            key={shape.name}
            type="button"
            aria-pressed={shape.width === width && shape.height === height}
            onClick={() => resize(shape)}
            className="h-7 rounded-md border border-line text-xs transition-colors hover:bg-hover aria-pressed:bg-selected"
          >
            {shape.name}
          </button>
        ))}
      </div>
      <Field label="Width">
        <NumberInput
          label="Width"
          value={width}
          min={16}
          max={7680}
          step={2}
          onCommit={(value) => resize({ width: Math.round(value), height })}
        />
      </Field>
      <Field label="Height">
        <NumberInput
          label="Height"
          value={height}
          min={16}
          max={7680}
          step={2}
          onCommit={(value) => resize({ width, height: Math.round(value) })}
        />
      </Field>
    </Section>
  );
}
