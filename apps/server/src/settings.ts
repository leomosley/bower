import type { Preset, PresetContent, Theme } from "@b0wer/contracts";
import { eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { Changes } from "./changes.ts";
import { Database } from "./database.ts";
import { presets, settings } from "./schema.ts";

type SettingsRow = typeof settings.$inferSelect;

export class Settings extends Context.Service<
  Settings,
  {
    readonly read: () => Omit<SettingsRow, "id">;
    readonly finishOnboarding: Effect.Effect<void>;
    readonly setTheme: (theme: Theme) => Effect.Effect<void>;
    readonly setAgentEnabled: (enabled: boolean) => Effect.Effect<void>;
    readonly presets: () => ReadonlyArray<Preset>;
    readonly savePreset: (name: string, content: PresetContent) => Effect.Effect<void>;
    readonly removePreset: (presetId: string) => Effect.Effect<void>;
  }
>()("bower/Settings") {
  static readonly layer = Layer.effect(
    Settings,
    Effect.gen(function* () {
      const database = yield* Database;
      const { shellChanged } = yield* Changes;

      const change = (values: Partial<Omit<SettingsRow, "id">>) =>
        Effect.sync(() =>
          database.update(settings).set(values).where(eq(settings.id, 1)).run()
        ).pipe(Effect.andThen(shellChanged));

      return Settings.of({
        read: () => {
          const row = database.select().from(settings).where(eq(settings.id, 1)).get();
          return row ?? { onboarded: false, theme: "system", agentEnabled: true };
        },
        finishOnboarding: change({ onboarded: true }),
        setTheme: (theme) => change({ theme }),
        setAgentEnabled: (agentEnabled) => change({ agentEnabled }),
        presets: () => database.select().from(presets).all(),
        savePreset: (name, content) =>
          Effect.sync(() =>
            database.insert(presets).values({ id: crypto.randomUUID(), name, content }).run()
          ).pipe(Effect.andThen(shellChanged)),
        removePreset: (presetId) =>
          Effect.sync(() => database.delete(presets).where(eq(presets.id, presetId)).run()).pipe(
            Effect.andThen(shellChanged)
          ),
      });
    })
  );
}
