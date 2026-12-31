import type { BowerError, Notice } from "@b0wer/contracts";
import { Context, Effect, FiberMap, Layer } from "effect";
import { Editor } from "../projects/editor.ts";
import { Projects } from "../projects/projects.ts";

const longestSilence = 30 * 60_000;

export class OutsideWork extends Context.Service<
  OutsideWork,
  {
    readonly start: (projectId: string) => Effect.Effect<void, BowerError>;
    readonly end: (projectId: string, notice: Notice) => Effect.Effect<void, BowerError>;
    readonly heardFrom: (projectId: string) => Effect.Effect<void>;
  }
>()("bower/OutsideWork") {
  static readonly layer = Layer.effect(
    OutsideWork,
    Effect.gen(function* () {
      const projects = yield* Projects;
      const editor = yield* Editor;
      const watching = yield* FiberMap.make<string>();
      const heardAt = new Map<string, number>();

      const heardFrom = (projectId: string) =>
        Effect.sync(() => {
          heardAt.set(projectId, Date.now());
        });

      const conclude = Effect.fn("OutsideWork.conclude")(function* (
        projectId: string,
        notice: Notice
      ) {
        const { finished } = yield* projects.get(projectId);
        yield* projects.setWork(projectId, "outside", null);
        yield* projects.setNotice(projectId, finished ? null : notice);
      });

      const untilSilent = (projectId: string): Effect.Effect<void, BowerError> =>
        Effect.gen(function* () {
          yield* Effect.sleep("1 minute");
          const { changedAt } = yield* projects.get(projectId);
          const latest = Math.max(changedAt, heardAt.get(projectId) ?? 0);
          if (Date.now() - latest < longestSilence) {
            yield* untilSilent(projectId);
          }
        });

      const watch = (projectId: string) =>
        editor
          .use(projectId)
          .pipe(
            Effect.andThen(untilSilent(projectId)),
            Effect.andThen(conclude(projectId, "failed")),
            Effect.scoped,
            Effect.ignore
          );

      return OutsideWork.of({
        heardFrom,
        start: Effect.fn("OutsideWork.start")(function* (projectId) {
          yield* projects.get(projectId);
          yield* heardFrom(projectId);
          if (yield* FiberMap.has(watching, projectId)) {
            return;
          }
          yield* projects.setNotice(projectId, null);
          yield* projects.setWork(projectId, "outside", { kind: "editing", startedAt: Date.now() });
          yield* FiberMap.run(watching, projectId, watch(projectId));
        }),
        end: Effect.fn("OutsideWork.end")(function* (projectId, notice) {
          yield* FiberMap.remove(watching, projectId);
          yield* conclude(projectId, notice);
        }),
      });
    })
  );
}
