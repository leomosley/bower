import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { failure, hyperframes } from "../hyperframes.ts";
import { requireProgram, runCommand } from "../process.ts";
import type { Project } from "./projects.ts";

export interface LookedFrame {
  readonly time: number;
  readonly jpeg: string;
}

export const lookAtFrames = Effect.fn("lookAtFrames")(function* (
  { path }: Pick<Project, "path">,
  times: ReadonlyArray<number>
) {
  const sorted = [...new Set(times)].toSorted((left, right) => left - right);
  const folder = yield* Effect.acquireRelease(
    Effect.sync(() => mkdtempSync(join(tmpdir(), "bower-look-"))),
    (made) => Effect.sync(() => rmSync(made, { recursive: true, force: true }))
  );
  const ffmpeg = yield* requireProgram("ffmpeg", "Looking at frames");
  const { exitCode, output } = yield* hyperframes(
    ["snapshot", ".", "-o", folder, "--at", sorted.join(","), "--no-end"],
    { reason: "Looking at frames", cwd: path }
  );
  const names = readdirSync(folder)
    .filter((name) => name.endsWith(".png"))
    .toSorted(new Intl.Collator("en", { numeric: true }).compare);
  if (exitCode !== 0 || names.length < sorted.length) {
    return yield* failure("The frames could not be drawn", output);
  }
  return yield* Effect.forEach(
    sorted,
    Effect.fnUntraced(function* (time, index) {
      const name = names[index];
      if (!name) {
        return yield* new BowerError({ message: "A frame is missing" });
      }
      const small = join(folder, `${index}.jpg`);
      yield* runCommand([
        ffmpeg,
        "-v",
        "error",
        "-y",
        "-i",
        join(folder, name),
        "-vf",
        "scale='if(gt(iw,ih),min(960,iw),-2)':'if(gt(iw,ih),-2,min(960,ih))'",
        "-q:v",
        "4",
        small,
      ]);
      const bytes = yield* Effect.promise(() => Bun.file(small).arrayBuffer());
      return { time, jpeg: Buffer.from(bytes).toString("base64") } satisfies LookedFrame;
    })
  );
}, Effect.scoped);
