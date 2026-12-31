import { parseComposition } from "@b0wer/composition";
import {
  BowerError,
  type ExportQuality,
  type ExportSettings,
  type ExportState,
} from "@b0wer/contracts";
import { Context, Effect, Exit, FiberMap, Layer, Option, Schema } from "effect";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { Changes } from "../changes.ts";
import { revealFile } from "../dialogs.ts";
import { failure, hyperframes } from "../hyperframes.ts";
import { compositionFile, type Project, Projects } from "./projects.ts";
import { type StoredExport, Versions } from "./versions.ts";

const Progress = Schema.fromJsonString(Schema.Struct({ pct: Schema.Finite }));
const decodeProgress = Schema.decodeUnknownOption(Progress);
const progressPrefix = "@hf-progress ";

const progressOf = (line: string): number | null =>
  line.startsWith(progressPrefix)
    ? Option.match(decodeProgress(line.slice(progressPrefix.length)), {
        onNone: () => null,
        onSome: ({ pct }) => pct / 100,
      })
    : null;

const qualityArguments: Readonly<Record<ExportQuality, ReadonlyArray<string>>> = {
  draft: ["-q", "draft"],
  looks: ["-q", "looks"],
  delivery: ["-q", "delivery", "--crf", "10"],
};

const renderArguments = (
  file: string,
  { quality, frameRate }: ExportSettings
): ReadonlyArray<string> => [
  "render",
  ".",
  "-o",
  file,
  ...qualityArguments[quality],
  "--fps",
  String(frameRate),
  "--include-outside-files",
];

export class Exports extends Context.Service<
  Exports,
  {
    readonly state: (projectId: string) => ExportState;
    readonly run: (
      projectId: string,
      settings: ExportSettings
    ) => Effect.Effect<StoredExport, BowerError>;
    readonly start: (
      projectId: string,
      settings: ExportSettings
    ) => Effect.Effect<void, BowerError>;
    readonly cancel: (projectId: string) => Effect.Effect<void>;
    readonly reveal: (exportId: string) => Effect.Effect<void, BowerError>;
  }
>()("bower/Exports") {
  static readonly layer = Layer.effect(
    Exports,
    Effect.gen(function* () {
      const projects = yield* Projects;
      const versions = yield* Versions;
      const { publish } = yield* Changes;
      const states = new Map<string, ExportState>();
      const running = yield* FiberMap.make<string>();
      const runFork = yield* FiberMap.runtime(running)<never>();
      const context = yield* Effect.context<never>();

      const setState = (projectId: string, state: ExportState) =>
        Effect.suspend(() => {
          states.set(projectId, state);
          return publish(projectId, { _tag: "Export", state });
        });

      const isCurrent = (projectId: string, startedAt: number): boolean => {
        const state = states.get(projectId);
        return state?._tag === "Running" && state.startedAt === startedAt;
      };

      const render = Effect.fn("Exports.render")(function* (
        project: Project,
        settings: ExportSettings,
        startedAt: number
      ) {
        const { width, height, duration } = yield* Effect.try({
          try: () => parseComposition(readFileSync(compositionFile(project), "utf8")),
          catch: () => new BowerError({ message: "The project file could not be read" }),
        });
        const edit = versions.editOf(project.path) ?? "";
        const file = versions.newFile(project.path, project.name);
        const { exitCode, output } = yield* hyperframes(renderArguments(file, settings), {
          reason: "Exporting",
          cwd: project.path,
          onLine: (line) => {
            const progress = progressOf(line);
            if (progress !== null && isCurrent(project.id, startedAt)) {
              Effect.runForkWith(context)(
                setState(project.id, { _tag: "Running", progress, startedAt })
              );
            }
          },
        }).pipe(Effect.onInterrupt(() => Effect.sync(() => rmSync(file, { force: true }))));
        if (exitCode !== 0 || !existsSync(file)) {
          return yield* failure("The export failed", output);
        }
        const { size } = statSync(file);
        const exportId = yield* versions.add(project.id, {
          path: file,
          edit,
          settings,
          width,
          height,
          duration,
          size,
        });
        return yield* versions.get(exportId);
      });

      const run = Effect.fn("Exports.run")(function* (projectId: string, settings: ExportSettings) {
        if (states.get(projectId)?._tag === "Running") {
          return yield* new BowerError({ message: "This project is already exporting" });
        }
        const project = yield* projects.get(projectId);
        const startedAt = Date.now();
        yield* setState(projectId, { _tag: "Running", progress: 0, startedAt });
        yield* projects.setWork(projectId, "export", { kind: "rendering", startedAt });
        return yield* render(project, settings, startedAt).pipe(
          Effect.onExit((exit) =>
            Effect.gen(function* () {
              yield* projects.setWork(projectId, "export", null);
              const failed = Exit.isFailure(exit) && !Exit.hasInterrupts(exit);
              const { finished } = yield* Effect.orDie(projects.get(projectId));
              if (Exit.isSuccess(exit)) {
                yield* setState(projectId, { _tag: "Done", exportId: exit.value.id });
              }
              if (Exit.isFailure(exit)) {
                const error = Option.getOrNull(Exit.findErrorOption(exit));
                yield* setState(
                  projectId,
                  failed
                    ? { _tag: "Failed", message: error?.message ?? "The export failed" }
                    : { _tag: "Idle" }
                );
              }
              if (!finished && (failed || Exit.isSuccess(exit))) {
                yield* projects.setNotice(projectId, failed ? "failed" : "ready");
              }
            })
          )
        );
      });

      const state = (projectId: string): ExportState => states.get(projectId) ?? { _tag: "Idle" };

      return Exports.of({
        state,
        run,
        start: Effect.fn("Exports.start")(function* (projectId, settings) {
          if (states.get(projectId)?._tag === "Running") {
            return yield* new BowerError({ message: "This project is already exporting" });
          }
          runFork(projectId, run(projectId, settings));
        }),
        cancel: (projectId) => FiberMap.remove(running, projectId),
        reveal: Effect.fn("Exports.reveal")(function* (exportId) {
          const { path } = yield* versions.get(exportId);
          if (!existsSync(path)) {
            return yield* new BowerError({ message: "That export is no longer there" });
          }
          yield* revealFile(path);
        }),
      });
    })
  );
}
