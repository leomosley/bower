import type { Shell } from "@b0wer/contracts";
import { Context, Effect, Layer, type Scope, Stream } from "effect";
import { Claude } from "./agent/claude.ts";
import { Changes } from "./changes.ts";
import { BowerConfig } from "./config.ts";
import { Media } from "./media/media.ts";
import { Projects } from "./projects/projects.ts";
import { Settings } from "./settings.ts";

export class ShellState extends Context.Service<
  ShellState,
  { readonly watch: Effect.Effect<Stream.Stream<Shell>, never, Scope.Scope> }
>()("bower/ShellState") {
  static readonly layer = Layer.effect(
    ShellState,
    Effect.gen(function* () {
      const { contentPort } = yield* BowerConfig;
      const changes = yield* Changes;
      const settings = yield* Settings;
      const projects = yield* Projects;
      const media = yield* Media;
      const claude = yield* Claude;

      const read = (): Shell => {
        const { onboarded, theme } = settings.read();
        return {
          onboarded,
          theme,
          contentPort,
          projects: projects.list(),
          media: media.list(),
          agents: [claude.agent()],
          presets: settings.presets(),
        };
      };

      return ShellState.of({
        watch: changes.shell.pipe(
          Effect.map((changed) =>
            Stream.concat(
              Stream.succeed(undefined),
              changed.pipe(Stream.debounce("20 millis"))
            ).pipe(Stream.map(read))
          )
        ),
      });
    })
  );
}
