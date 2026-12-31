import {
  applyEdits,
  CompositionProblem,
  needsReload,
  parseComposition,
  runtimeFolder,
} from "@b0wer/composition";
import {
  BowerError,
  type Composition,
  type Edit,
  type EditorState,
  type Song,
} from "@b0wer/contracts";
import { Context, Effect, Layer, Schedule, Semaphore, type Scope } from "effect";
import {
  existsSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { Changes } from "../changes.ts";
import { BowerConfig } from "../config.ts";
import { Media } from "../media/media.ts";
import { analyseSong, type SongAnalysis } from "./music.ts";
import { compositionFile, type Project, Projects } from "./projects.ts";
import { RuntimeFiles } from "./runtime-files.ts";
import { scriptFiles } from "./script-files.ts";

interface OpenProject {
  readonly lock: Semaphore.Semaphore;
  users: number;
  html: string;
  composition: Composition;
  problem: string | null;
  revision: number;
  undo: ReadonlyArray<string>;
  redo: ReadonlyArray<string>;
  scriptsChangedAt: number;
  songs: ReadonlyMap<string, SongAnalysis>;
  music: string;
}

const historyLimit = 200;
const emptyCanvas: Composition = { width: 1080, height: 1920, duration: 0, clips: [] };

const writeFileWhole = (path: string, content: string): void => {
  const unfinished = `${path}.saving`;
  writeFileSync(unfinished, content);
  renameSync(unfinished, path);
};

const latestScriptChange = ({ path }: Project): number => {
  return Math.max(0, ...scriptFiles(path).map((file) => statSync(join(path, file)).mtimeMs));
};

const readableProblem = (error: unknown): string =>
  error instanceof CompositionProblem ? error.message : "The project file could not be read";

const tryParse = (
  html: string,
  fallback: Composition
): Pick<OpenProject, "composition" | "problem"> => {
  try {
    return { composition: parseComposition(html), problem: null };
  } catch (error) {
    return { composition: fallback, problem: readableProblem(error) };
  }
};

const isLocal = (src: string): boolean => !/^[a-z]+:|^\/\//i.test(src);

const soundSources = ({ clips }: Composition): ReadonlyArray<string> => [
  ...new Set(
    clips.flatMap(({ kind, src, muted }) =>
      src && isLocal(src) && (kind === "audio" || (kind === "video" && !muted)) ? [src] : []
    )
  ),
];

export class Editor extends Context.Service<
  Editor,
  {
    readonly use: (projectId: string) => Effect.Effect<void, BowerError, Scope.Scope>;
    readonly state: (projectId: string) => Effect.Effect<EditorState, BowerError>;
    readonly readFiles: (projectId: string) => Effect.Effect<void, BowerError>;
    readonly settle: (projectId: string) => Effect.Effect<void>;
    readonly edit: (
      projectId: string,
      edits: ReadonlyArray<Edit>
    ) => Effect.Effect<void, BowerError>;
    readonly undo: (projectId: string) => Effect.Effect<void, BowerError>;
    readonly redo: (projectId: string) => Effect.Effect<void, BowerError>;
  }
>()("bower/Editor") {
  static readonly layer = Layer.effect(
    Editor,
    Effect.gen(function* () {
      const projects = yield* Projects;
      const media = yield* Media;
      const runtimeFiles = yield* RuntimeFiles;
      const { publish } = yield* Changes;
      const { cacheFolder } = yield* BowerConfig;
      const scope = yield* Effect.scope;
      const opened = new Map<string, OpenProject>();
      const analysing = new Set<string>();

      const toState = (project: Project, open: OpenProject): EditorState => ({
        revision: open.revision,
        composition: open.composition,
        problem: open.problem,
        missingSources: [
          ...new Set(
            open.composition.clips.flatMap(({ src }) => (src && isLocal(src) ? [src] : []))
          ),
        ].filter((src) => !existsSync(join(project.path, src))),
        canUndo: open.undo.length > 0,
        canRedo: open.redo.length > 0,
        songs: soundSources(open.composition).flatMap((src): ReadonlyArray<Song> => {
          const analysis = open.songs.get(src);
          return analysis ? [{ src, ...analysis.song }] : [];
        }),
      });

      const announce = (project: Project, open: OpenProject, reload: boolean) =>
        Effect.suspend(() => {
          open.revision += 1;
          return publish(project.id, { _tag: "Editor", editor: toState(project, open), reload });
        });

      const writeMusic = (project: Project, open: OpenProject): boolean => {
        const levels = Object.fromEntries(
          soundSources(open.composition).flatMap((src) => {
            const analysis = open.songs.get(src);
            return analysis ? [[src, analysis.levels]] : [];
          })
        );
        const music = `window.__bowerMusic = ${JSON.stringify(levels)};\n`;
        const file = join(project.path, runtimeFolder, "music.js");
        const isSame =
          music === open.music || (existsSync(file) && readFileSync(file, "utf8") === music);
        open.music = music;
        if (!isSame) {
          writeFileWhole(file, music);
        }
        return !isSame;
      };

      const analyseMusic = Effect.fn("Editor.analyseMusic")(function* (
        project: Project,
        open: OpenProject
      ) {
        const waiting = soundSources(open.composition).filter(
          (src) =>
            !open.songs.has(src) &&
            !analysing.has(`${project.id}/${src}`) &&
            existsSync(join(project.path, src))
        );
        waiting.forEach((src) => analysing.add(`${project.id}/${src}`));
        yield* Effect.forEach(waiting, (src) =>
          Effect.gen(function* () {
            const analysis = yield* analyseSong(cacheFolder, realpathSync(join(project.path, src)));
            open.songs = new Map([...open.songs, [src, analysis]]);
            yield* announce(project, open, writeMusic(project, open));
          }).pipe(
            Effect.catchCause((cause) => Effect.logWarning("Could not analyse", src, cause)),
            Effect.ensuring(Effect.sync(() => analysing.delete(`${project.id}/${src}`))),
            Effect.forkIn(scope)
          )
        );
      });

      const show = Effect.fn("Editor.show")(function* (
        project: Project,
        open: OpenProject,
        html: string,
        scriptsChanged = false
      ) {
        const { composition, problem } = tryParse(html, open.composition);
        const reload = scriptsChanged || problem !== null || needsReload(open.html, html);
        open.html = html;
        open.composition = composition;
        open.problem = problem;
        const musicChanged = writeMusic(project, open);
        yield* announce(project, open, reload || musicChanged);
        yield* analyseMusic(project, open);
      });

      const readDisk = Effect.fn("Editor.readDisk")(function* (
        project: Project,
        open: OpenProject
      ) {
        const file = compositionFile(project);
        if (!existsSync(file)) {
          return;
        }
        const html = readFileSync(file, "utf8");
        const scriptsChangedAt = latestScriptChange(project);
        const scriptsChanged = scriptsChangedAt !== open.scriptsChangedAt;
        if (html === open.html && !scriptsChanged) {
          return;
        }
        if (html !== open.html) {
          open.undo = [...open.undo, open.html].slice(-historyLimit);
          open.redo = [];
        }
        open.scriptsChangedAt = scriptsChangedAt;
        yield* show(project, open, html, scriptsChanged);
        yield* projects.contentChanged(project.id);
      });

      const load = Effect.fn("Editor.load")(function* (projectId: string) {
        const project = yield* projects.get(projectId);
        const known = opened.get(projectId);
        if (known) {
          return { project, open: known };
        }
        const file = compositionFile(project);
        if (!existsSync(file)) {
          return yield* new BowerError({ message: "The files of this project are missing" });
        }
        yield* runtimeFiles.refresh(project.path);
        const html = readFileSync(file, "utf8");
        const open: OpenProject = {
          lock: yield* Semaphore.make(1),
          users: 0,
          html,
          ...tryParse(html, emptyCanvas),
          revision: 1,
          undo: [],
          redo: [],
          scriptsChangedAt: latestScriptChange(project),
          songs: new Map(),
          music: "",
        };
        opened.set(projectId, open);
        yield* analyseMusic(project, open);
        return { project, open };
      });

      const readFiles = Effect.fn("Editor.readFiles")(function* (projectId: string) {
        const { project, open } = yield* load(projectId);
        yield* readDisk(project, open).pipe(open.lock.withPermits(1));
      });

      const settle = (projectId: string): Effect.Effect<void> =>
        Effect.suspend(() =>
          [...analysing].some((key) => key.startsWith(`${projectId}/`))
            ? Effect.sleep("50 millis").pipe(Effect.andThen(settle(projectId)))
            : Effect.void
        );

      const change = Effect.fn("Editor.change")(function* (
        projectId: string,
        next: (
          project: Project,
          open: OpenProject
        ) => Effect.Effect<Pick<OpenProject, "html" | "undo" | "redo">, BowerError>
      ) {
        const { project, open } = yield* load(projectId);
        yield* Effect.gen(function* () {
          yield* readDisk(project, open);
          const { html, undo, redo } = yield* next(project, open);
          if (html === open.html) {
            return;
          }
          writeFileWhole(compositionFile(project), html);
          open.undo = undo.slice(-historyLimit);
          open.redo = redo;
          yield* show(project, open, html);
          yield* projects.contentChanged(projectId);
        }).pipe(open.lock.withPermits(1));
      });

      const edit = (projectId: string, edits: ReadonlyArray<Edit>) =>
        change(
          projectId,
          Effect.fn("Editor.edit")(function* (project, open) {
            const mediaIds = edits.flatMap((one) => ("mediaId" in one ? [one.mediaId] : []));
            yield* media.link(project, mediaIds);
            const links = media.linksOf(projectId);
            const html = yield* Effect.try({
              try: () =>
                applyEdits(open.html, edits, (mediaId) => {
                  const file = media.find(mediaId);
                  const src = links.get(mediaId);
                  return file && src ? { ...file, src } : undefined;
                }),
              catch: (error) => new BowerError({ message: readableProblem(error) }),
            });
            return { html, undo: [...open.undo, open.html], redo: [] };
          })
        );

      const undo = (projectId: string) =>
        change(projectId, (_, open) => {
          const html = open.undo.at(-1);
          return Effect.succeed({
            html: html ?? open.html,
            undo: open.undo.slice(0, -1),
            redo: [...open.redo, open.html],
          });
        });

      const redo = (projectId: string) =>
        change(projectId, (_, open) => {
          const html = open.redo.at(-1);
          return Effect.succeed({
            html: html ?? open.html,
            undo: [...open.undo, open.html],
            redo: open.redo.slice(0, -1),
          });
        });

      const use = (projectId: string) =>
        Effect.acquireRelease(
          load(projectId).pipe(
            Effect.tap(({ open }) =>
              Effect.sync(() => {
                open.users += 1;
              })
            )
          ),
          ({ open }) =>
            Effect.sync(() => {
              open.users -= 1;
            })
        ).pipe(Effect.asVoid);

      const missing = new Map<string, string>();
      const checkProject = Effect.fn("Editor.checkProject")(function* (
        projectId: string,
        open: OpenProject
      ) {
        const project = yield* projects.get(projectId);
        yield* readDisk(project, open).pipe(open.lock.withPermits(1));
        const sources = toState(project, open).missingSources.join("\n");
        const before = missing.get(projectId);
        missing.set(projectId, sources);
        if (before !== undefined && before !== sources) {
          yield* announce(project, open, true);
        }
      });
      const checkOpenProjects = Effect.suspend(() =>
        Effect.forEach(
          [...opened].filter(([, open]) => open.users > 0),
          ([projectId, open]) => checkProject(projectId, open)
        )
      );
      yield* checkOpenProjects.pipe(
        Effect.catchCause((cause) => Effect.logWarning("Could not check open projects", cause)),
        Effect.repeat(Schedule.spaced("300 millis")),
        Effect.forkScoped
      );

      return Editor.of({
        use,
        state: (projectId) =>
          load(projectId).pipe(Effect.map(({ project, open }) => toState(project, open))),
        readFiles,
        settle,
        edit,
        undo,
        redo,
      });
    })
  );
}
