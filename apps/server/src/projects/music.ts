import type { SongLevels } from "@b0wer/composition/runtime";
import { BowerError, peaksPerSecond, type Song } from "@b0wer/contracts";
import { analyzeMusicFromSignal } from "@hyperframes/core/beats";
import { Effect } from "effect";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { requireProgram } from "../process.ts";

export interface SongAnalysis {
  readonly levels: SongLevels;
  readonly song: Omit<Song, "src">;
}

const sampleRate = 22_050;
const levelRate = 60;
const beatFade = 0.16;

type FilterKind = "low" | "high";

const filterSamples = (
  samples: Float32Array,
  kind: FilterKind,
  frequency: number
): Float32Array => {
  const angle = (2 * Math.PI * frequency) / sampleRate;
  const cosine = Math.cos(angle);
  const alpha = Math.sin(angle) / Math.SQRT2;
  const scale = 1 + alpha;
  const edge = (kind === "low" ? 1 - cosine : 1 + cosine) / 2 / scale;
  const middle = (kind === "low" ? 1 - cosine : -(1 + cosine)) / scale;
  const feedback = [(-2 * cosine) / scale, (1 - alpha) / scale] as const;
  const output = new Float32Array(samples.length);
  let [input1, input2, output1, output2] = [0, 0, 0, 0];
  for (let index = 0; index < samples.length; index++) {
    const input = samples[index] ?? 0;
    const value =
      edge * input +
      middle * input1 +
      edge * input2 -
      feedback[0] * output1 -
      feedback[1] * output2;
    [input2, input1, output2, output1] = [input1, input, output1, value];
    output[index] = value;
  }
  return output;
};

const loudnessPerFrame = (samples: Float32Array, rate: number): ReadonlyArray<number> => {
  const hop = sampleRate / rate;
  const frames = Math.ceil(samples.length / hop);
  return Array.from({ length: frames }, (_, frame) => {
    const part = samples.subarray(Math.floor(frame * hop), Math.floor((frame + 1) * hop));
    const energy = part.reduce((total, sample) => total + sample * sample, 0);
    return Math.sqrt(energy / Math.max(1, part.length));
  });
};

const normalise = (values: ReadonlyArray<number>): ReadonlyArray<number> => {
  const loud =
    values.toSorted((left, right) => left - right)[Math.floor(values.length * 0.98)] ?? 0;
  return values.map((value) => (loud > 0 ? Math.min(1, value / loud) : 0));
};

const withFalloff = (values: ReadonlyArray<number>): ReadonlyArray<number> => {
  let held = 0;
  return values.map((value) => {
    held = Math.max(value, held * 0.88);
    return held;
  });
};

const toBytes = (values: ReadonlyArray<number>): ReadonlyArray<number> =>
  values.map((value) => Math.round(value * 255));

const bandLevels = (samples: Float32Array) =>
  toBytes(withFalloff(normalise(loudnessPerFrame(samples, levelRate))));

const beatLevels = (beats: ReadonlyArray<number>, length: number): ReadonlyArray<number> => {
  let next = 0;
  return toBytes(
    Array.from({ length }, (_, frame) => {
      const time = frame / levelRate;
      while (next < beats.length && (beats[next] ?? 0) <= time) {
        next++;
      }
      const last = beats[next - 1];
      return last === undefined ? 0 : Math.exp(-(time - last) / beatFade);
    })
  );
};

const decode = Effect.fn("decodeSong")(function* (path: string) {
  const ffmpeg = yield* requireProgram("ffmpeg", "Reading music");
  return yield* Effect.tryPromise({
    try: async () => {
      const child = Bun.spawn(
        [
          ffmpeg,
          "-v",
          "error",
          "-i",
          path,
          "-vn",
          "-ac",
          "1",
          "-ar",
          String(sampleRate),
          "-f",
          "f32le",
          "-",
        ],
        { stdout: "pipe", stderr: "ignore", stdin: "ignore" }
      );
      return new Float32Array(await new Response(child.stdout).arrayBuffer());
    },
    catch: () => new BowerError({ message: "bower could not read that music file" }),
  });
});

const analyse = Effect.fn("analyseSong")(function* (path: string) {
  const samples = yield* decode(path);
  const { beatTimes, bpm } = yield* Effect.tryPromise({
    try: () =>
      analyzeMusicFromSignal({ sampleRate, channels: [samples] }, { pause: () => Bun.sleep(0) }),
    catch: () => new BowerError({ message: "bower could not find the beats in that music" }),
  });
  const level = bandLevels(samples);
  return {
    levels: {
      rate: levelRate,
      bands: {
        level,
        bass: bandLevels(filterSamples(samples, "low", 140)),
        mid: bandLevels(filterSamples(filterSamples(samples, "high", 300), "low", 2500)),
        treble: bandLevels(filterSamples(samples, "high", 4000)),
        beat: beatLevels(beatTimes, level.length),
      },
    },
    song: {
      bpm: bpm === null ? null : Math.round(bpm * 10) / 10,
      beats: beatTimes.map((time) => Math.round(time * 1000) / 1000),
      peaks: normalise(loudnessPerFrame(samples, peaksPerSecond)).map(
        (peak) => Math.round(peak * 100) / 100
      ),
    },
  } satisfies SongAnalysis;
});

export const analyseSong = Effect.fn("analyseSongOnce")(function* (
  cacheFolder: string,
  path: string
) {
  const { mtimeMs, size } = statSync(path);
  const file = join(cacheFolder, `${Bun.hash(`${path}:${mtimeMs}:${size}`).toString(36)}.json`);
  if (existsSync(file)) {
    return yield* Effect.promise(() => Bun.file(file).json() as Promise<SongAnalysis>);
  }
  const analysis = yield* analyse(path);
  yield* Effect.promise(() => Bun.write(file, JSON.stringify(analysis)));
  return analysis;
});
