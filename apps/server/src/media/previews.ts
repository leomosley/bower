import { Context, Effect, Layer, Semaphore } from "effect";
import { existsSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";
import { type BowerError, stripFrames } from "@b0wer/contracts";
import { BowerConfig } from "../config.ts";
import { requireProgram, runCommand } from "../process.ts";

interface PreviewSource {
  readonly path: string;
  readonly kind: "video" | "audio" | "image";
  readonly codec: string | null;
  readonly duration: number | null;
}

const playableCodecs = new Set(["h264", "vp8", "vp9", "av1"]);

const stripFrameSize = 96;
const longVideo = 120;

const stripFilter = (duration: number): string =>
  [
    `fps=${stripFrames / duration}`,
    `scale=${stripFrameSize}:${stripFrameSize}:force_original_aspect_ratio=increase`,
    `crop=${stripFrameSize}:${stripFrameSize}`,
    `tpad=stop_mode=clone:stop=${stripFrames}`,
    `tile=${stripFrames}x1`,
  ].join(",");

const needsProxy = ({ kind, codec }: PreviewSource): boolean =>
  kind === "video" && codec !== null && !playableCodecs.has(codec);

export class Previews extends Context.Service<
  Previews,
  {
    readonly thumbnail: (source: PreviewSource) => Effect.Effect<string, BowerError>;
    readonly strip: (source: PreviewSource) => Effect.Effect<string, BowerError>;
    readonly playable: (source: PreviewSource) => Effect.Effect<string, BowerError>;
  }
>()("bower/Previews") {
  static readonly layer = Layer.effect(
    Previews,
    Effect.gen(function* () {
      const { cacheFolder } = yield* BowerConfig;
      const limit = yield* Semaphore.make(3);

      const cached = Effect.fn("Previews.cached")(function* (
        source: PreviewSource,
        extension: string,
        argumentsFor: (input: string) => ReadonlyArray<string>
      ) {
        const { mtimeMs, size } = statSync(source.path);
        const key = Bun.hash(`${source.path}:${mtimeMs}:${size}`).toString(36);
        const file = join(cacheFolder, `${key}${extension}`);
        if (existsSync(file)) {
          return file;
        }
        const ffmpeg = yield* requireProgram("ffmpeg", "Showing media");
        const unfinished = join(cacheFolder, `${key}-${crypto.randomUUID()}${extension}`);
        yield* runCommand([ffmpeg, "-v", "error", "-y", ...argumentsFor(source.path), unfinished]);
        if (existsSync(unfinished)) {
          renameSync(unfinished, file);
        }
        return file;
      }, limit.withPermits(1));

      return Previews.of({
        thumbnail: (source) =>
          cached(source, ".jpg", (input) => [
            ...(source.kind === "video" ? ["-ss", String((source.duration ?? 0) * 0.2)] : []),
            "-i",
            input,
            "-frames:v",
            "1",
            "-vf",
            "scale=320:-2",
          ]),
        strip: (source) =>
          cached(source, "-strip.jpg", (input) => [
            ...((source.duration ?? 0) > longVideo ? ["-skip_frame", "nokey"] : []),
            "-i",
            input,
            "-frames:v",
            "1",
            "-vf",
            stripFilter(source.duration || 1),
          ]),
        playable: (source) =>
          needsProxy(source)
            ? cached(source, ".mp4", (input) => [
                "-i",
                input,
                "-vf",
                "scale='min(1920,iw)':-2,format=yuv420p",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-g",
                "15",
                "-c:a",
                "aac",
                "-movflags",
                "+faststart",
              ])
            : Effect.succeed(source.path),
      });
    })
  );
}
