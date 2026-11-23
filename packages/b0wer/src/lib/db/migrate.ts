import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { Effect } from "effect";
import type { Database } from "~/lib/db";
import initial from "~/lib/db/migrations/0000_initial.sql" with { type: "text" };
import editor from "~/lib/db/migrations/0001_tidy_tusk.sql" with { type: "text" };
import journal from "~/lib/db/migrations/meta/_journal.json";
import { runtimeOperation } from "~/lib/runtime";

export const migrateDatabase = Effect.fn("migrateDatabase")(function* (db: Database) {
  const directory = yield* Effect.acquireRelease(
    runtimeOperation("Could not prepare database migrations.", () =>
      mkdtemp(join(tmpdir(), "b0wer-migrations-"))
    ),
    (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true }))
  );
  yield* runtimeOperation("Could not apply database migrations.", async () => {
    await mkdir(join(directory, "meta"));
    await writeFile(join(directory, "meta/_journal.json"), JSON.stringify(journal));
    await writeFile(join(directory, "0000_initial.sql"), initial);
    await writeFile(join(directory, "0001_tidy_tusk.sql"), editor);
    await migrate(db, { migrationsFolder: directory });
  });
}, Effect.scoped);
