import { BowerError } from "@b0wer/contracts";
import { Effect, Option, Schema } from "effect";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { failure, hyperframes } from "./hyperframes.ts";
import { requireProgram, runCommand } from "./process.ts";

const Transcript = Schema.Array(
  Schema.Struct({ text: Schema.String, start: Schema.Finite, end: Schema.Finite })
);
export type Transcript = typeof Transcript.Type;

const decodeTranscript = Schema.decodeUnknownOption(Transcript);
const speechModel = "parakeet";

const installSpeechModel = Effect.fn("installSpeechModel")(function* () {
  const { exitCode, output } = yield* hyperframes(["models", "install", speechModel], {
    reason: "Turning speech into text",
  });
  if (exitCode !== 0) {
    return yield* failure("The speech model could not be installed", output);
  }
});

export const transcribe = Effect.fn("transcribe")(function* (path: string) {
  const ffmpeg = yield* requireProgram("ffmpeg", "Turning speech into text");
  yield* installSpeechModel();
  const folder = yield* Effect.acquireRelease(
    Effect.sync(() => mkdtempSync(join(tmpdir(), "bower-speech-"))),
    (made) => Effect.sync(() => rmSync(made, { recursive: true, force: true }))
  );
  const sound = join(folder, "speech.wav");
  yield* runCommand([
    ffmpeg,
    "-v",
    "error",
    "-y",
    "-i",
    path,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    sound,
  ]);
  const { exitCode, output } = yield* hyperframes(
    ["transcribe", sound, "-d", folder, "-e", speechModel, "--json"],
    { reason: "Turning speech into text", cwd: folder }
  );
  if (exitCode !== 0) {
    return yield* failure("That could not be turned into text", output);
  }
  const transcript = yield* Effect.tryPromise({
    try: () => Bun.file(join(folder, "transcript.json")).json() as Promise<unknown>,
    catch: () => new BowerError({ message: "No speech was found" }),
  });
  return Option.getOrElse(decodeTranscript(transcript), () => []);
}, Effect.scoped);

export const transcriptText = (transcript: Transcript): string =>
  transcript
    .map(({ text }) => text.trim())
    .join(" ")
    .replaceAll(/ ([.,!?;:])/g, "$1");
