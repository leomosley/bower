import type {
  Ease,
  EffectUse,
  Key,
  KeyedParam,
  Motion,
  MusicBand,
  MusicParam,
  Param,
  SettingValue,
} from "@b0wer/contracts";

export type MusicLevels = Readonly<Record<MusicBand, number>>;

export const silence: MusicLevels = { level: 0, bass: 0, mid: 0, treble: 0, beat: 0 };

const eases: Readonly<Record<Ease, (progress: number) => number>> = {
  linear: (progress) => progress,
  in: (progress) => progress ** 3,
  out: (progress) => 1 - (1 - progress) ** 3,
  inOut: (progress) => (progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2),
  hold: () => 0,
};

export const isKeyed = (value: SettingValue | undefined): value is KeyedParam =>
  typeof value === "object" && "keys" in value;

export const isMusic = (value: SettingValue | undefined): value is MusicParam =>
  typeof value === "object" && "music" in value;

const valueBetween = (before: Key, after: Key, time: number): number => {
  const length = after.time - before.time;
  if (length <= 0) {
    return after.value;
  }
  const progress = eases[before.ease]((time - before.time) / length);
  return before.value + (after.value - before.value) * progress;
};

const valueOfKeys = (keys: ReadonlyArray<Key>, time: number): number => {
  const first = keys[0];
  const last = keys.at(-1);
  if (!first || !last) {
    return 0;
  }
  if (time <= first.time) {
    return first.value;
  }
  if (time >= last.time) {
    return last.value;
  }
  const next = keys.findIndex((key) => key.time > time);
  return valueBetween(keys[next - 1] ?? first, keys[next] ?? last, time);
};

export const evaluateParam = (param: Param, time: number, music: MusicLevels): number => {
  if (typeof param === "number") {
    return param;
  }
  if (isMusic(param)) {
    return param.from + (param.to - param.from) * music[param.music];
  }
  return valueOfKeys(param.keys, time);
};

export const evaluateSetting = (
  value: SettingValue,
  time: number,
  music: MusicLevels
): number | string | boolean =>
  typeof value === "string" || typeof value === "boolean"
    ? value
    : evaluateParam(value, time, music);

const sortKeys = (keys: ReadonlyArray<Key>): ReadonlyArray<Key> =>
  keys.toSorted((left, right) => left.time - right.time);

export const withKey = (param: Param, key: Key): KeyedParam => ({
  keys: sortKeys([
    ...(isKeyed(param) ? param.keys : []).filter(({ time }) => Math.abs(time - key.time) > 0.001),
    key,
  ]),
});

export const withoutKey = (param: KeyedParam, time: number): Param => {
  const keys = param.keys.filter((key) => Math.abs(key.time - time) > 0.001);
  return keys.length === 0 ? valueOfKeys(param.keys, time) : { keys };
};

const windowKeys = (param: KeyedParam, from: number, to: number): KeyedParam => {
  const inside = param.keys.filter(({ time }) => time > from && time < to);
  const before = param.keys.findLast(({ time }) => time <= from);
  const edge = (time: number, ease: Ease): Key => ({
    time: time - from,
    value: valueOfKeys(param.keys, time),
    ease,
  });
  return {
    keys: [
      edge(from, before?.ease ?? "linear"),
      ...inside.map((key) => ({ ...key, time: key.time - from })),
      edge(to, "linear"),
    ],
  };
};

const windowSetting = <Value extends SettingValue>(value: Value, from: number, to: number) =>
  isKeyed(value) ? windowKeys(value, from, to) : value;

export const windowMotion = (motion: Motion, from: number, to: number): Motion =>
  Object.fromEntries(
    Object.entries(motion).map(([property, param]) => [property, windowSetting(param, from, to)])
  );

export const windowEffects = (
  effects: ReadonlyArray<EffectUse>,
  from: number,
  to: number
): ReadonlyArray<EffectUse> =>
  effects.map((use) => ({
    ...use,
    settings: Object.fromEntries(
      Object.entries(use.settings).map(([name, value]) => [name, windowSetting(value, from, to)])
    ),
  }));
