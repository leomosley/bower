import { Database as SqliteFile } from "bun:sqlite";
import { type BunSQLiteDatabase, drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { Context, Effect, Layer } from "effect";
import { resolve } from "node:path";
import { BowerConfig } from "./config.ts";
import * as schema from "./schema.ts";

export class Database extends Context.Service<Database, BunSQLiteDatabase<typeof schema>>()(
  "bower/Database"
) {
  static readonly layer = Layer.effect(
    Database,
    Effect.gen(function* () {
      const { databaseFile } = yield* BowerConfig;
      const file = yield* Effect.acquireRelease(
        Effect.sync(() => new SqliteFile(databaseFile, { create: true })),
        (open) => Effect.sync(() => open.close())
      );
      file.run("PRAGMA journal_mode = WAL");
      file.run("PRAGMA foreign_keys = ON");
      const database = drizzle(file, { schema });
      migrate(database, { migrationsFolder: resolve(import.meta.dir, "../migrations") });
      database.insert(schema.settings).values({ id: 1 }).onConflictDoNothing().run();
      return database;
    })
  );
}
