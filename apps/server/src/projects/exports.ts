import { BowerError, type ExportQuality, type ExportState } from "@b0wer/contracts";
import { Context, Effect, Exit, FiberMap, Layer, Option, Schema } from "effect";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { Changes } from "../changes.ts";
import { revealFile } from "../dialogs.ts";
import { failure, hyperframes } from "../hyperframes.ts";
import { type Project, Projects } from "./projects.ts";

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

const fileNameOf = (name: string): string =>
  name
    .replaceAll(/[/\\:*?"<>|\u0000-\u001F]/g, "-")
    .replace(/^\.+/, "")
    .trim() || "Edit";

const freeFile = (folder: string, name: string, number = 1): string => {
  const file = join(folder, `${name}${number === 1 ? "" : ` ${number}`}.mp4`);
  return existsSync(file) ? freeFile(folder, name, number + 1) : file;
};

export class Exports extends Context.Service<
  Exports,
  {
    readonly state: (projectId: string) => ExportState;
    readonly run: (projectId: string, quality: ExportQuality) => Effect.Effect<string, BowerError>;
    readonly start: (projectId: string, quality: ExportQuality) => Effect.Effect<void, BowerError>;
    readonly cancel: (projectId: string) => Effect.Effect<void>;
    readonly reveal: (projectId: string) => Effect.Effect<void, BowerError>;
  }
>()("bower/Exports") {
  static readonly layer = Layer.effect(
    Exports,
    Effect.gen(function* () {
      const projects = yield* Projects;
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
        quality: ExportQuality,
        startedAt: number
      ) {
        const folder = join(project.path, "renders");
        mkdirSync(folder, { recursive: true });
        const file = freeFile(folder, fileNameOf(project.name));
        const { exitCode, output } = yield* hyperframes(
          ["render", ".", "-o", file, "-q", quality, "--include-outside-files"],
          {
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
          }
        ).pipe(Effect.onInterrupt(() => Effect.sync(() => rmSync(file, { force: true }))));
        if (exitCode !== 0 || !existsSync(file)) {
          return yield* failure("The export failed", output);
        }
        return file;
      });

      const run = Effect.fn("Exports.run")(function* (projectId: string, quality: ExportQuality) {
        if (states.get(projectId)?._tag === "Running") {
          return yield* new BowerError({ message: "This project is already exporting" });
        }
        const project = yield* projects.get(projectId);
        const startedAt = Date.now();
        yield* setState(projectId, { _tag: "Running", progress: 0, startedAt });
        yield* projects.setWork(projectId, "export", { kind: "rendering", startedAt });
        return yield* render(project, quality, startedAt).pipe(
          Effect.onExit((exit) =>
            Effect.gen(function* () {
              yield* projects.setWork(projectId, "export", null);
              const failed = Exit.isFailure(exit) && !Exit.hasInterrupts(exit);
              const { finished } = yield* Effect.orDie(projects.get(projectId));
              if (Exit.isSuccess(exit)) {
                yield* setState(projectId, {
                  _tag: "Done",
                  file: basename(exit.value),
                  path: exit.value,
                });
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
        start: Effect.fn("Exports.start")(function* (projectId, quality) {
          if (states.get(projectId)?._tag === "Running") {
            return yield* new BowerError({ message: "This project is already exporting" });
          }
          runFork(projectId, run(projectId, quality));
        }),
        cancel: (projectId) => FiberMap.remove(running, projectId),
        reveal: Effect.fn("Exports.reveal")(function* (projectId) {
          const current = state(projectId);
          if (current._tag !== "Done" || !existsSync(current.path)) {
            return yield* new BowerError({ message: "That export is no longer there" });
          }
          yield* revealFile(current.path);
        }),
      });
    })
  );
}
