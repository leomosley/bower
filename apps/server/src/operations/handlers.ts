import { builtInEffects } from "@b0wer/composition/effects";
import { BowerError, type Edit, highestSettings, PresetContent } from "@b0wer/contracts";
import { Effect, Schema } from "effect";
import { existsSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import type { Media } from "../media/media.ts";
import type { Editor } from "../projects/editor.ts";
import type { Exports } from "../projects/exports.ts";
import { findProject } from "../projects/find-project.ts";
import { type LookedFrame, lookAtFrames } from "../projects/look.ts";
import type { Projects } from "../projects/projects.ts";
import type { Settings } from "../settings.ts";
import { transcribe } from "../transcribe.ts";
import type {
  bowerOperations,
  Operation,
  outsideOperations,
  projectOperations,
} from "./definitions.ts";
import type { OutsideWork } from "./outside-work.ts";

export interface OperationServices {
  readonly projects: Projects["Service"];
  readonly media: Media["Service"];
  readonly editor: Editor["Service"];
  readonly exports: Exports["Service"];
  readonly settings: Settings["Service"];
  readonly outsideWork: OutsideWork["Service"];
}

export class LookedFrames {
  constructor(readonly frames: ReadonlyArray<LookedFrame>) {}
}

type InputOf<Wanted extends Operation> = Wanted["input"]["Type"];
type Outcome = Effect.Effect<unknown, BowerError>;

type ProjectHandlers<Operations extends Readonly<Record<string, Operation>>> = {
  readonly [Name in keyof Operations]: (
    projectId: string,
    input: InputOf<Operations[Name]>
  ) => Outcome;
};

type BowerHandlers = {
  readonly [Name in keyof typeof bowerOperations]: (
    input: InputOf<(typeof bowerOperations)[Name]>
  ) => Outcome;
};

const done = { done: true };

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

export const makeProjectHandlers = ({
  projects,
  media,
  editor,
  exports,
  outsideWork,
}: OperationServices): ProjectHandlers<typeof projectOperations & typeof outsideOperations> => {
  const describeEdit = Effect.fn("describeEdit")(function* (projectId: string) {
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

  const localFile = Effect.fn("localFile")(function* (projectId: string, src: string) {
    const { path } = yield* projects.get(projectId);
    const file = isAbsolute(src) ? src : join(path, src);
    if (!existsSync(file)) {
      return yield* new BowerError({ message: `There is no file at ${src}` });
    }
    return file;
  });

  return {
    read_edit: (projectId) => describeEdit(projectId),
    change_edit: Effect.fn("change_edit")(function* (projectId, { edits }) {
      const [problem] = unknownSettings(edits);
      if (problem) {
        return yield* new BowerError({ message: problem });
      }
      yield* editor.edit(projectId, edits);
      return yield* describeEdit(projectId);
    }),
    replace_media: Effect.fn("replace_media")(function* (projectId, { clip: id, file }) {
      const mediaIds = yield* media.add([file]);
      yield* editor.edit(
        projectId,
        mediaIds.map((mediaId) => ({ _tag: "ReplaceMedia", id, mediaId }))
      );
      const { composition } = yield* editor.state(projectId);
      return composition.clips.find((clip) => clip.id === id);
    }),
    undo: (projectId) => editor.undo(projectId).pipe(Effect.as(done)),
    list_media: (projectId) =>
      Effect.sync(() => {
        const links = media.linksOf(projectId);
        return media.list().map((item) => ({ ...item, inProject: links.get(item.id) ?? null }));
      }),
    add_media: Effect.fn("add_media")(function* (projectId, { paths }) {
      const mediaIds = yield* media.add(paths);
      if (mediaIds.length < paths.length) {
        return yield* new BowerError({
          message: `Only ${mediaIds.length} of ${paths.length} files could be read, so none were added to the project`,
        });
      }
      yield* media.link(yield* projects.get(projectId), mediaIds);
      const links = media.linksOf(projectId);
      return mediaIds.map((id) => ({ id, src: links.get(id) }));
    }),
    remove_media: Effect.fn("remove_media")(function* (projectId, { mediaId }) {
      yield* media.unlink(yield* projects.get(projectId), mediaId);
      return done;
    }),
    look: Effect.fn("look")(function* (projectId, { times }) {
      yield* editor.settle(projectId);
      return new LookedFrames(yield* lookAtFrames(yield* projects.get(projectId), times));
    }),
    song_beats: Effect.fn("song_beats")(function* (projectId) {
      yield* editor.settle(projectId);
      const { songs } = yield* editor.state(projectId);
      return songs.map(({ src, bpm, beats }) => ({ src, bpm, beats }));
    }),
    transcribe: (projectId, { src }) =>
      localFile(projectId, src).pipe(Effect.flatMap((file) => transcribe(file))),
    rename_project: (projectId, { name }) => projects.rename(projectId, name).pipe(Effect.as(done)),
    export_video: Effect.fn("export_video")(function* (projectId, chosen) {
      yield* editor.settle(projectId);
      const { path, version } = yield* exports.run(projectId, { ...highestSettings, ...chosen });
      return { path, version };
    }),
    start_work: (projectId) => outsideWork.start(projectId).pipe(Effect.as(done)),
    end_work: (projectId, { failed }) =>
      outsideWork.end(projectId, failed ? "failed" : "ready").pipe(Effect.as(done)),
    finish_project: (projectId) => projects.setFinished(projectId, true).pipe(Effect.as(done)),
  };
};

const decodePreset = Schema.decodeUnknownEffect(PresetContent);

export const makeBowerHandlers = ({ projects, settings }: OperationServices): BowerHandlers => ({
  list_projects: () =>
    Effect.sync(() =>
      projects.list().map(({ id, name, group, path, finished, missing, work }) => ({
        id,
        name,
        group,
        path,
        finished,
        missing,
        working: work !== null,
      }))
    ),
  create_project: Effect.fn("create_project")(function* ({ from, ...wanted }) {
    const source = from ? yield* findProject(projects.list(), from, wanted.group) : null;
    const id = yield* projects.create({ ...wanted, ...(source ? { from: source } : {}) });
    const { name, path } = yield* projects.get(id);
    return { id, name, path };
  }),
  move_project: Effect.fn("move_project")(function* ({ project, group }) {
    const id = yield* findProject(projects.list(), project);
    yield* projects.move(id, group ?? null);
    const { name, path } = yield* projects.get(id);
    return { id, name, path };
  }),
  list_effects: () =>
    Effect.succeed(
      builtInEffects.map(({ id, name, settings: known }) => ({ id, name, settings: known }))
    ),
  list_presets: () => Effect.sync(settings.presets),
  save_preset: Effect.fn("save_preset")(function* ({ name, effect, style }) {
    const content = yield* decodePreset(
      effect ? { _tag: "Effect", effect } : { _tag: "Text", style }
    ).pipe(Effect.mapError(() => new BowerError({ message: "Give an effect or a text style" })));
    yield* settings.savePreset(name, content);
    return done;
  }),
});
