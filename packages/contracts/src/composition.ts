import { Schema } from "effect";
import { EffectUse, Motion } from "./param.ts";

export const ClipKind = Schema.Literals(["video", "audio", "image", "text", "scene"]);
export type ClipKind = typeof ClipKind.Type;

export const Box = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
});
export type Box = typeof Box.Type;

export const Fit = Schema.Literals(["cover", "contain", "fill"]);
export type Fit = typeof Fit.Type;

export const TextStyle = Schema.Struct({
  fontFamily: Schema.String,
  fontSize: Schema.Finite,
  fontWeight: Schema.Finite,
  color: Schema.String,
  align: Schema.Literals(["left", "center", "right"]),
});
export type TextStyle = typeof TextStyle.Type;

const clipFields = {
  name: Schema.String,
  start: Schema.Finite,
  duration: Schema.Finite,
  track: Schema.Finite,
  mediaStart: Schema.Finite,
  rate: Schema.Finite,
  volume: Schema.Finite,
  fadeIn: Schema.Finite,
  fadeOut: Schema.Finite,
  muted: Schema.Boolean,
  hidden: Schema.Boolean,
  box: Box,
  fit: Fit,
  motion: Motion,
  effects: Schema.Array(EffectUse),
};

export const Clip = Schema.Struct({
  id: Schema.String,
  kind: ClipKind,
  ...clipFields,
  src: Schema.NullOr(Schema.String),
  text: Schema.NullOr(Schema.String),
  textStyle: Schema.NullOr(TextStyle),
});
export type Clip = typeof Clip.Type;

export const ClipChange = Schema.Struct({
  name: Schema.optionalKey(clipFields.name),
  start: Schema.optionalKey(clipFields.start),
  duration: Schema.optionalKey(clipFields.duration),
  track: Schema.optionalKey(clipFields.track),
  mediaStart: Schema.optionalKey(clipFields.mediaStart),
  rate: Schema.optionalKey(clipFields.rate),
  volume: Schema.optionalKey(clipFields.volume),
  fadeIn: Schema.optionalKey(clipFields.fadeIn),
  fadeOut: Schema.optionalKey(clipFields.fadeOut),
  muted: Schema.optionalKey(clipFields.muted),
  hidden: Schema.optionalKey(clipFields.hidden),
  box: Schema.optionalKey(clipFields.box),
  fit: Schema.optionalKey(clipFields.fit),
  motion: Schema.optionalKey(clipFields.motion),
  effects: Schema.optionalKey(clipFields.effects),
  text: Schema.optionalKey(Schema.String),
  textStyle: Schema.optionalKey(TextStyle),
});
export type ClipChange = typeof ClipChange.Type;

export const Composition = Schema.Struct({
  width: Schema.Finite,
  height: Schema.Finite,
  duration: Schema.Finite,
  clips: Schema.Array(Clip),
});
export type Composition = typeof Composition.Type;

export const AddMedia = Schema.TaggedStruct("AddMedia", {
  mediaId: Schema.String,
  start: Schema.Finite,
  track: Schema.optionalKey(Schema.Finite),
});
export const ReplaceMedia = Schema.TaggedStruct("ReplaceMedia", {
  id: Schema.String,
  mediaId: Schema.String,
});
export const AddText = Schema.TaggedStruct("AddText", {
  text: Schema.String,
  start: Schema.Finite,
});
export const UpdateClip = Schema.TaggedStruct("UpdateClip", {
  id: Schema.String,
  change: ClipChange,
});
export const SplitClip = Schema.TaggedStruct("SplitClip", {
  id: Schema.String,
  time: Schema.Finite,
});
export const TrimClip = Schema.TaggedStruct("TrimClip", {
  id: Schema.String,
  start: Schema.Finite,
  end: Schema.Finite,
});
export const RemoveClips = Schema.TaggedStruct("RemoveClips", {
  ids: Schema.Array(Schema.String),
});
export const DuplicateClips = Schema.TaggedStruct("DuplicateClips", {
  ids: Schema.Array(Schema.String),
});
export const SetCanvas = Schema.TaggedStruct("SetCanvas", {
  width: Schema.Finite,
  height: Schema.Finite,
});

export const Edit = Schema.Union([
  AddMedia,
  ReplaceMedia,
  AddText,
  UpdateClip,
  SplitClip,
  TrimClip,
  RemoveClips,
  DuplicateClips,
  SetCanvas,
]);
export type Edit = typeof Edit.Type;
