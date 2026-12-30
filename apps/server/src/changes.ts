import type { ProjectEvent } from "@b0wer/contracts";
import { Context, Effect, Layer, PubSub, type Scope, Stream } from "effect";

interface ProjectChange {
  readonly projectId: string;
  readonly event: ProjectEvent;
}

export class Changes extends Context.Service<
  Changes,
  {
    readonly shellChanged: Effect.Effect<void>;
    readonly shell: Effect.Effect<Stream.Stream<void>, never, Scope.Scope>;
    readonly publish: (projectId: string, event: ProjectEvent) => Effect.Effect<void>;
    readonly project: (
      projectId: string
    ) => Effect.Effect<Stream.Stream<ProjectEvent>, never, Scope.Scope>;
  }
>()("bower/Changes") {
  static readonly layer = Layer.effect(
    Changes,
    Effect.gen(function* () {
      const shell = yield* PubSub.sliding<void>(1);
      const projects = yield* PubSub.unbounded<ProjectChange>();
      return Changes.of({
        shellChanged: PubSub.publish(shell, undefined).pipe(Effect.asVoid),
        shell: PubSub.subscribe(shell).pipe(Effect.map(Stream.fromSubscription)),
        publish: (projectId, event) =>
          PubSub.publish(projects, { projectId, event }).pipe(Effect.asVoid),
        project: (projectId) =>
          PubSub.subscribe(projects).pipe(
            Effect.map((subscription) =>
              Stream.fromSubscription(subscription).pipe(
                Stream.filter((change) => change.projectId === projectId),
                Stream.map(({ event }) => event)
              )
            )
          ),
      });
    })
  );
}
