import { BowerError, type MediaItem } from "@b0wer/contracts";
import { Effect, Option, Schema } from "effect";
import { requireProgram, runCommand } from "../process.ts";

const Probe = Schema.Struct({
  streams: Schema.Array(
    Schema.Struct({
      codec_type: Schema.optionalKey(Schema.String),
      codec_name: Schema.optionalKey(Schema.String),
      width: Schema.optionalKey(Schema.Finite),
      height: Schema.optionalKey(Schema.Finite),
      disposition: Schema.optionalKey(
        Schema.Struct({ attached_pic: Schema.optionalKey(Schema.Finite) })
      ),
      side_data_list: Schema.optionalKey(
        Schema.Array(Schema.Struct({ rotation: Schema.optionalKey(Schema.Finite) }))
      ),
    })
  ),
  format: Schema.Struct({
    format_name: Schema.String,
    duration: Schema.optionalKey(Schema.String),
  }),
});

const decodeProbe = Schema.decodeUnknownOption(Schema.fromJsonString(Probe));

export type MediaFacts = Pick<MediaItem, "kind" | "duration" | "width" | "height" | "hasAudio"> & {
  readonly codec: string | null;
};

const imageFormat = /image2|_pipe$|^gif$/;

const factsOf = ({ streams, format }: typeof Probe.Type): MediaFacts | null => {
  const picture = streams.find(
    (stream) => stream.codec_type === "video" && stream.disposition?.attached_pic !== 1
  );
  const hasAudio = streams.some((stream) => stream.codec_type === "audio");
  const duration = Number.parseFloat(format.duration ?? "");
  const length = Number.isFinite(duration) ? duration : null;
  if (!picture) {
    return hasAudio
      ? { kind: "audio", duration: length, width: null, height: null, hasAudio, codec: null }
      : null;
  }
  const isTurned = picture.side_data_list?.some(({ rotation }) => (rotation ?? 0) % 180 !== 0);
  const size = [picture.width ?? null, picture.height ?? null] as const;
  const [width, height] = isTurned ? size.toReversed() : size;
  const isImage = imageFormat.test(format.format_name);
  return {
    kind: isImage ? "image" : "video",
    duration: isImage ? null : length,
    width: width ?? null,
    height: height ?? null,
    hasAudio,
    codec: picture.codec_name ?? null,
  };
};

export const probeMedia = Effect.fn("probeMedia")(function* (path: string) {
  const ffprobe = yield* requireProgram("ffprobe", "Reading media");
  const { output } = yield* runCommand([
    ffprobe,
    "-v",
    "error",
    "-show_streams",
    "-show_format",
    "-of",
    "json",
    path,
  ]);
  const facts = Option.match(decodeProbe(output), { onNone: () => null, onSome: factsOf });
  if (!facts) {
    return yield* new BowerError({ message: "bower can only use video, audio and image files" });
  }
  return facts;
});
