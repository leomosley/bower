import { Schema } from "effect";

export const ExportQuality = Schema.Literals(["draft", "looks", "delivery"]);
export type ExportQuality = typeof ExportQuality.Type;

export const FrameRate = Schema.Literals([24, 30, 60]);
export type FrameRate = typeof FrameRate.Type;

export const ExportSettings = Schema.Struct({ quality: ExportQuality, frameRate: FrameRate });
export type ExportSettings = typeof ExportSettings.Type;

export const highestSettings: ExportSettings = { quality: "delivery", frameRate: 60 };

export const ExportState = Schema.Union([
  Schema.TaggedStruct("Idle", {}),
  Schema.TaggedStruct("Running", { progress: Schema.Finite, startedAt: Schema.Finite }),
  Schema.TaggedStruct("Done", { exportId: Schema.String }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type ExportState = typeof ExportState.Type;

export const VideoExport = Schema.Struct({
  id: Schema.String,
  version: Schema.Finite,
  name: Schema.String,
  path: Schema.String,
  missing: Schema.Boolean,
  settings: ExportSettings,
  width: Schema.Finite,
  height: Schema.Finite,
  duration: Schema.Finite,
  size: Schema.Finite,
  createdAt: Schema.Finite,
});
export type VideoExport = typeof VideoExport.Type;
