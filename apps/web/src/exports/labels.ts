import type { ExportQuality, VideoExport } from "@b0wer/contracts";

export const qualityNames: Readonly<Record<ExportQuality, string>> = {
  delivery: "Best",
  looks: "Good",
  draft: "Draft",
};

export const percentLabel = (progress: number): string => `${Math.round(progress * 100)}%`;

const megabyte = 1_000_000;
const gigabyte = 1_000 * megabyte;

export const sizeLabel = (bytes: number): string =>
  bytes < gigabyte
    ? `${Math.max(0.1, bytes / megabyte).toFixed(bytes < 10 * megabyte ? 1 : 0)} MB`
    : `${(bytes / gigabyte).toFixed(1)} GB`;

export const settingsLabel = ({ settings: { quality, frameRate } }: VideoExport): string =>
  `${qualityNames[quality]} · ${frameRate} fps`;
