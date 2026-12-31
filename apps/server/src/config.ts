import { Config, Context, Effect, Layer } from "effect";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export class BowerConfig extends Context.Service<
  BowerConfig,
  {
    readonly home: string;
    readonly projectsFolder: string;
    readonly mediaFolder: string;
    readonly cacheFolder: string;
    readonly databaseFile: string;
    readonly webFolder: string;
    readonly port: number;
    readonly contentPort: number;
    readonly devPort: number;
  }
>()("bower/Config") {
  static readonly layer = Layer.effect(
    BowerConfig,
    Effect.gen(function* () {
      const home = resolve(
        yield* Config.String("BOWER_HOME").pipe(Config.withDefault(join(homedir(), "bower")))
      );
      const port = yield* Config.Int("BOWER_PORT").pipe(Config.withDefault(4747));
      const folders = {
        projectsFolder: join(home, "projects"),
        mediaFolder: join(home, "media"),
        cacheFolder: join(home, ".cache"),
      };
      Object.values(folders).forEach((folder) => mkdirSync(folder, { recursive: true }));
      return BowerConfig.of({
        home,
        ...folders,
        databaseFile: join(home, "bower.sqlite"),
        webFolder: resolve(import.meta.dir, "../../web/dist/client"),
        port,
        contentPort: port + 1,
        devPort: yield* Config.Int("BOWER_DEV_PORT").pipe(Config.withDefault(3000)),
      });
    })
  );
}
