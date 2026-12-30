import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import {
  BowerError,
  Edit,
  EffectUse,
  ExportQuality,
  PresetContent,
  TextStyle,
} from "@b0wer/contracts";
import { builtInEffects } from "@b0wer/composition/effects";
import { Cause, Effect, Schema } from "effect";
import { existsSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { z } from "zod";
import type { Media } from "../media/media.ts";
import type { Editor } from "../projects/editor.ts";
import type { Exports } from "../projects/exports.ts";
import { lookAtFrames } from "../projects/look.ts";
import type { Projects } from "../projects/projects.ts";
import type { Settings } from "../settings.ts";
import { transcribe } from "../transcribe.ts";

export interface ToolServices {
  readonly projects: Projects["Service"];
  readonly media: Media["Service"];
  readonly editor: Editor["Service"];
  readonly exports: Exports["Service"];
  readonly settings: Settings["Service"];
}

type Content =
  { type: "text"; text: string } | { type: "image"; data: string; mimeType: "image/jpeg" };

const text = (value: unknown): ReadonlyArray<Content> => [
  { type: "text", text: typeof value === "string" ? value : JSON.stringify(value) },
];

const jsonShape = (schema: Schema.Top): z.ZodType => {
  const { schema: root, definitions } = Schema.toJsonSchemaDocument(schema);
  return z.fromJSONSchema({ ...root, $defs: definitions } as Parameters<
    typeof z.fromJSONSchema
  >[0]);
};

const decodeEdits = Schema.decodeUnknownEffect(Schema.Array(Edit));
const decodePreset = Schema.decodeUnknownEffect(PresetContent);

const unknownSettings = (edits: ReadonlyArray<Edit>): ReadonlyArray<string> =>
  edits
    .flatMap((edit) => (edit._tag === "UpdateClip" ? (edit.change.effects ?? []) : []))
    .flatMap((use) => {
      const known = builtInEffects.find(({ id }) => id === use.effect)?.settings;
      const wrong = Object.keys(use.settings).filter((name) => known && !(name in known));
      return known && wrong.length > 0
        ? [
            `${use.effect} has no setting called ${wrong.join(" or ")}. It has ${Object.keys(known).join(", ")}.`,
          ]
        : [];
    });

const checkEdits = Effect.fn("checkEdits")(function* (given: unknown) {
  const edits = yield* decodeEdits(given);
  const [problem] = unknownSettings(edits);
  if (problem) {
    return yield* new BowerError({ message: problem });
  }
  return edits;
});

const explain = (error: unknown): string =>
  error instanceof Error ? error.message : "That did not work";

export const readingTools = [
  "read_edit",
  "list_media",
  "look",
  "song_beats",
  "transcribe",
  "list_presets",
].map((name) => `mcp__bower__${name}`);

export const changingTools = [
  "change_edit",
  "undo",
  "add_media",
  "remove_media",
  "rename_project",
  "export_video",
  "save_preset",
].map((name) => `mcp__bower__${name}`);

export const makeTools = (projectId: string, services: ToolServices) => {
  const { projects, media, editor, exports, settings } = services;

  const run = async (work: Effect.Effect<ReadonlyArray<Content>, unknown>) => {
    const exit = await Effect.runPromiseExit(work);
    return exit._tag === "Success"
      ? { content: [...exit.value] }
      : { content: [...text(explain(Cause.squash(exit.cause)))], isError: true };
  };

  const describeEdit = Effect.fn("describeEdit")(function* () {
    const { name } = yield* projects.get(projectId);
    const state = yield* editor.state(projectId);
    return {
      name,
      ...state.composition,
      problem: state.problem,
      missingFiles: state.missingSources,
      songs: state.songs.map(({ src, bpm, beats }) => ({ src, bpm, beats: beats.length })),
    };
  });

  const localFile = Effect.fn("localFile")(function* (src: string) {
    const { path } = yield* projects.get(projectId);
    const file = isAbsolute(src) ? src : join(path, src);
    if (!existsSync(file)) {
      return yield* new BowerError({ message: `There is no file at ${src}` });
    }
    return file;
  });

  return createSdkMcpServer({
    name: "bower",
    version: "1.0.0",
    tools: [
      tool(
        "read_edit",
        "Read the current edit: canvas, clips, settings, songs, problems.",
        {},
        () => run(describeEdit().pipe(Effect.map(text)))
      ),
      tool(
        "change_edit",
        "Make one or more edits as a single undo step. Times are seconds. UpdateClip changes only the fields given, but motion, effects, box and textStyle are replaced whole, so include the parts to keep. AddMedia takes a mediaId from list_media. Clips move to a free track if they would overlap.",
        { edits: z.array(jsonShape(Edit)) },
        ({ edits }) =>
          run(
            checkEdits(edits).pipe(
              Effect.flatMap((checked) => editor.edit(projectId, checked)),
              Effect.andThen(describeEdit()),
              Effect.map(text)
            )
          )
      ),
      tool("undo", "Undo the last change to the edit, whoever made it.", {}, () =>
        run(editor.undo(projectId).pipe(Effect.as(text("Undone"))))
      ),
      tool(
        "list_media",
        "List every file in the media store. inProject has the path to use in index.html if the file is in this project.",
        {},
        () =>
          run(
            Effect.sync(() => {
              const links = media.linksOf(projectId);
              return text(
                media.list().map((item) => ({ ...item, inProject: links.get(item.id) ?? null }))
              );
            })
          )
      ),
      tool(
        "add_media",
        "Link files on this computer into the media store and this project. Files are never copied. Use absolute paths.",
        { paths: z.array(z.string()) },
        ({ paths }) =>
          run(
            Effect.gen(function* () {
              const project = yield* projects.get(projectId);
              const mediaIds = yield* media.add(paths);
              yield* media.link(project, mediaIds);
              const links = media.linksOf(projectId);
              return text(mediaIds.map((id) => ({ id, src: links.get(id) })));
            })
          )
      ),
      tool(
        "remove_media",
        "Take a file out of this project. It stays in the media store. Clips that use it will show as missing.",
        { mediaId: z.string() },
        ({ mediaId }) =>
          run(
            Effect.gen(function* () {
              yield* media.unlink(yield* projects.get(projectId), mediaId);
              return text("Removed");
            })
          )
      ),
      tool(
        "look",
        "See what the edit looks like at up to 8 moments, as images. Use it to check visual work.",
        { times: z.array(z.number().min(0)).min(1).max(8) },
        ({ times }) =>
          run(
            Effect.gen(function* () {
              const frames = yield* lookAtFrames(yield* projects.get(projectId), times);
              return frames.flatMap(({ time, jpeg }): ReadonlyArray<Content> => [
                { type: "text", text: `${time}s` },
                { type: "image", data: jpeg, mimeType: "image/jpeg" },
              ]);
            })
          )
      ),
      tool(
        "song_beats",
        "Get the tempo and the time of every beat of the sound in the edit. Times count from the start of the file, so take away the clip's mediaStart and add its start.",
        {},
        () =>
          run(
            editor
              .state(projectId)
              .pipe(
                Effect.map(({ songs }) =>
                  text(songs.map(({ src, bpm, beats }) => ({ src, bpm, beats })))
                )
              )
          )
      ),
      tool(
        "transcribe",
        "Turn the speech in a media file into words with times. The first use downloads a speech model.",
        { src: z.string().describe("A path such as media/talk.mp4") },
        ({ src }) => run(localFile(src).pipe(Effect.flatMap(transcribe), Effect.map(text)))
      ),
      tool("rename_project", "Rename this project.", { name: z.string().min(1) }, ({ name }) =>
        run(projects.rename(projectId, name).pipe(Effect.as(text("Renamed"))))
      ),
      tool(
        "export_video",
        "Render the edit to an MP4 and wait for it. Returns the file path.",
        { quality: z.enum(ExportQuality.literals).default("looks") },
        ({ quality }) => run(exports.run(projectId, quality).pipe(Effect.map(text)))
      ),
      tool("list_presets", "List the saved effect and text style presets.", {}, () =>
        run(Effect.sync(() => text(settings.presets())))
      ),
      tool(
        "save_preset",
        "Save an effect with its settings, or a text style, so it can be reused in any project.",
        {
          name: z.string().min(1),
          effect: jsonShape(EffectUse).optional(),
          style: jsonShape(TextStyle).optional(),
        },
        ({ name, effect, style }) =>
          run(
            decodePreset(effect ? { _tag: "Effect", effect } : { _tag: "Text", style }).pipe(
              Effect.flatMap((content) => settings.savePreset(name, content)),
              Effect.as(text("Saved"))
            )
          )
      ),
    ],
  });
};
