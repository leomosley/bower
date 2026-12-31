import {
  ExportQuality,
  type ExportSettings as Settings,
  FrameRate,
  highestSettings,
} from "@b0wer/contracts";
import { useState } from "react";
import { Button } from "../ui/button.tsx";
import { Segments } from "../ui/segments.tsx";
import { qualityNames } from "./labels.ts";

const qualityOptions = ExportQuality.literals.map((value) => ({
  value,
  name: qualityNames[value],
}));

const frameRateOptions = FrameRate.literals.map((value) => ({
  value: String(value),
  name: String(value),
}));

const qualityHints: Readonly<Record<ExportQuality, string>> = {
  draft: "Quick and rough, to check timing",
  looks: "Looks right, with a smaller file",
  delivery: "The highest quality, with the largest file",
};

export function ExportSettings({ onExport }: { onExport: (settings: Settings) => void }) {
  const [{ quality, frameRate }, setSettings] = useState(highestSettings);
  const chooseFrameRate = (chosen: string) => {
    const next = FrameRate.literals.find((value) => String(value) === chosen);
    if (next) {
      setSettings((settings) => ({ ...settings, frameRate: next }));
    }
  };
  return (
    <>
      <div className="grid gap-1.5">
        <span className="text-xs text-quiet">Quality</span>
        <Segments
          label="Quality"
          options={qualityOptions}
          value={quality}
          onChange={(next) => setSettings((settings) => ({ ...settings, quality: next }))}
        />
        <span className="text-xs text-dim">{qualityHints[quality]}</span>
      </div>
      <div className="grid gap-1.5">
        <span className="text-xs text-quiet">Frames per second</span>
        <Segments
          label="Frames per second"
          options={frameRateOptions}
          value={String(frameRate)}
          onChange={chooseFrameRate}
        />
      </div>
      <Button variant="primary" size="small" onClick={() => onExport({ quality, frameRate })}>
        Export
      </Button>
    </>
  );
}
