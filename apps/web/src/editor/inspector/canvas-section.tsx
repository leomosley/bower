import type { Composition } from "@b0wer/contracts";
import { useSession } from "../session.ts";
import { FieldGrid, Section } from "./fields.tsx";
import { NumberField } from "./number-input.tsx";

const shapes = [
  { name: "9:16", width: 1080, height: 1920 },
  { name: "4:5", width: 1080, height: 1350 },
  { name: "1:1", width: 1080, height: 1080 },
  { name: "16:9", width: 1920, height: 1080 },
] as const;

const largestSide = 26;

const drawnSize = ({ width, height }: { readonly width: number; readonly height: number }) => {
  const scale = largestSide / Math.max(width, height);
  return { width: width * scale, height: height * scale };
};

export function CanvasSection({ composition: { width, height } }: { composition: Composition }) {
  const session = useSession();
  const resize = (size: { readonly width: number; readonly height: number }) =>
    session.edit({ _tag: "SetCanvas", width: size.width, height: size.height });
  const limits = { min: 16, max: 7680, step: 2 };
  return (
    <Section title="Picture size">
      <div className="grid grid-cols-4 gap-1.5">
        {shapes.map((shape) => (
          <button
            key={shape.name}
            type="button"
            aria-pressed={shape.width === width && shape.height === height}
            onClick={() => resize(shape)}
            className="group grid h-16 content-between justify-items-center rounded-md bg-field py-2 text-xs text-quiet transition-colors hover:text-ink aria-pressed:bg-selected aria-pressed:text-ink"
          >
            <span className="grid h-7 place-items-center">
              <span
                style={drawnSize(shape)}
                className="rounded-xs border-[1.5px] border-current group-aria-pressed:border-accent"
              />
            </span>
            {shape.name}
          </button>
        ))}
      </div>
      <FieldGrid>
        <NumberField
          {...limits}
          label="Width"
          value={width}
          onCommit={(value) => resize({ width: Math.round(value), height })}
        />
        <NumberField
          {...limits}
          label="Height"
          value={height}
          onCommit={(value) => resize({ width, height: Math.round(value) })}
        />
      </FieldGrid>
    </Section>
  );
}
