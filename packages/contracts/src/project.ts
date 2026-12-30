import { Schema } from "effect";
import { ChatItem } from "./chat.ts";
import { Composition } from "./composition.ts";

export const peaksPerSecond = 20;

export const Song = Schema.Struct({
  src: Schema.String,
  bpm: Schema.NullOr(Schema.Finite),
  beats: Schema.Array(Schema.Finite),
  peaks: Schema.Array(Schema.Finite),
});
export type Song = typeof Song.Type;

export const ExportQuality = Schema.Literals(["draft", "looks", "delivery"]);
export type ExportQuality = typeof ExportQuality.Type;

export const ExportState = Schema.Union([
  Schema.TaggedStruct("Idle", {}),
  Schema.TaggedStruct("Running", { progress: Schema.Finite, startedAt: Schema.Finite }),
  Schema.TaggedStruct("Done", { file: Schema.String, path: Schema.String }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type ExportState = typeof ExportState.Type;

export const EditorState = Schema.Struct({
  revision: Schema.Finite,
  composition: Composition,
  problem: Schema.NullOr(Schema.String),
  missingSources: Schema.Array(Schema.String),
  canUndo: Schema.Boolean,
  canRedo: Schema.Boolean,
  songs: Schema.Array(Song),
});
export type EditorState = typeof EditorState.Type;

export const ProjectEvent = Schema.Union([
  Schema.TaggedStruct("Chat", { items: Schema.Array(ChatItem) }),
  Schema.TaggedStruct("ChatItem", { item: ChatItem }),
  Schema.TaggedStruct("Editor", { editor: EditorState, reload: Schema.Boolean }),
  Schema.TaggedStruct("Export", { state: ExportState }),
]);
export type ProjectEvent = typeof ProjectEvent.Type;
