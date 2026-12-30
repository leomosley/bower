import { Schema } from "effect";

export const Ease = Schema.Literals(["linear", "in", "out", "inOut", "hold"]);
export type Ease = typeof Ease.Type;

export const Key = Schema.Struct({
  time: Schema.Finite,
  value: Schema.Finite,
  ease: Ease,
});
export type Key = typeof Key.Type;

export const MusicBand = Schema.Literals(["level", "bass", "mid", "treble", "beat"]);
export type MusicBand = typeof MusicBand.Type;

export const KeyedParam = Schema.Struct({ keys: Schema.Array(Key) });
export type KeyedParam = typeof KeyedParam.Type;

export const MusicParam = Schema.Struct({
  music: MusicBand,
  from: Schema.Finite,
  to: Schema.Finite,
});
export type MusicParam = typeof MusicParam.Type;

export const Param = Schema.Union([Schema.Finite, KeyedParam, MusicParam]);
export type Param = typeof Param.Type;

export const SettingValue = Schema.Union([Param, Schema.String, Schema.Boolean]);
export type SettingValue = typeof SettingValue.Type;

export const Motion = Schema.Struct({
  x: Schema.optionalKey(Param),
  y: Schema.optionalKey(Param),
  scale: Schema.optionalKey(Param),
  rotation: Schema.optionalKey(Param),
  opacity: Schema.optionalKey(Param),
});
export type Motion = typeof Motion.Type;
export type MotionProperty = keyof Motion;

export const EffectUse = Schema.Struct({
  id: Schema.String,
  effect: Schema.String,
  enabled: Schema.Boolean,
  settings: Schema.Record(Schema.String, SettingValue),
});
export type EffectUse = typeof EffectUse.Type;

export const NumberSetting = Schema.Struct({
  type: Schema.Literal("number"),
  label: Schema.String,
  min: Schema.Finite,
  max: Schema.Finite,
  step: Schema.Finite,
  default: Schema.Finite,
});
export const ColorSetting = Schema.Struct({
  type: Schema.Literal("color"),
  label: Schema.String,
  default: Schema.String,
});
export const ChoiceSetting = Schema.Struct({
  type: Schema.Literal("choice"),
  label: Schema.String,
  options: Schema.Array(Schema.String),
  default: Schema.String,
});
export const ToggleSetting = Schema.Struct({
  type: Schema.Literal("toggle"),
  label: Schema.String,
  default: Schema.Boolean,
});
export const Setting = Schema.Union([NumberSetting, ColorSetting, ChoiceSetting, ToggleSetting]);
export type Setting = typeof Setting.Type;

export const EffectDefinition = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  settings: Schema.Record(Schema.String, Setting),
});
export type EffectDefinition = typeof EffectDefinition.Type;
