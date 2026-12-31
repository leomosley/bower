import { BowerError, type VideoExport } from "@b0wer/contracts";
import { desc, eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { Changes } from "../changes.ts";
import { Database } from "../database.ts";
import { projects, videoExports } from "../schema.ts";
import { makeEditFingerprints } from "./edit-fingerprints.ts";
import { fileNameOf } from "./names.ts";

type Row = typeof videoExports.$inferSelect;
export type StoredExport = Row & { readonly path: string };
type NewExport = Omit<Row, "id" | "projectId" | "version" | "file" | "createdAt"> & {
  readonly path: string;
};

interface ProjectFolder {
  readonly id: string;
  readonly path: string;
}

interface ProjectExports {
  readonly exports: ReadonlyArray<VideoExport>;
  readonly isExported: boolean;
}

const extension = ".mp4";

const rendersIn = (projectPath: string): string => join(projectPath, "renders");

const freeFile = (folder: string, name: string, number = 1): string => {
  const file = join(folder, `${name}${number === 1 ? "" : ` ${number}`}${extension}`);
  return existsSync(file) ? freeFile(folder, name, number + 1) : file;
};

const isSameFile = (left: string, right: string): boolean =>
  statSync(left, { throwIfNoEntry: false })?.ino ===
  statSync(right, { throwIfNoEntry: false })?.ino;

const toVideoExport = ({ file, projectId: _, edit: __, ...stored }: StoredExport): VideoExport => ({
  ...stored,
  name: basename(file, extension),
  missing: !existsSync(stored.path),
});

export class Versions extends Context.Service<
  Versions,
  {
    readonly of: (project: ProjectFolder) => ProjectExports;
    readonly editOf: (projectPath: string) => string | null;
    readonly newFile: (projectPath: string, name: string) => string;
    readonly add: (projectId: string, created: NewExport) => Effect.Effect<string>;
    readonly get: (exportId: string) => Effect.Effect<StoredExport, BowerError>;
    readonly rename: (exportId: string, name: string) => Effect.Effect<void, BowerError>;
    readonly remove: (exportId: string) => Effect.Effect<void, BowerError>;
  }
>()("bower/Versions") {
  static readonly layer = Layer.effect(
    Versions,
    Effect.gen(function* () {
      const database = yield* Database;
      const { shellChanged } = yield* Changes;
      const editOf = makeEditFingerprints();

      const rowsOf = (projectId: string): ReadonlyArray<Row> =>
        database
          .select()
          .from(videoExports)
          .where(eq(videoExports.projectId, projectId))
          .orderBy(desc(videoExports.version))
          .all();

      const get = Effect.fn("Versions.get")(function* (exportId: string) {
        const found = database
          .select({ row: videoExports, projectPath: projects.path })
          .from(videoExports)
          .innerJoin(projects, eq(projects.id, videoExports.projectId))
          .where(eq(videoExports.id, exportId))
          .get();
        if (!found) {
          return yield* new BowerError({ message: "That export is no longer there" });
        }
        return { ...found.row, path: join(rendersIn(found.projectPath), found.row.file) };
      });

      const attempt = (work: () => void, message: string) =>
        Effect.try({ try: work, catch: () => new BowerError({ message }) });

      return Versions.of({
        editOf,
        get,
        of: ({ id, path }) => {
          const rows = rowsOf(id);
          const exports = rows.map((row) =>
            toVideoExport({ ...row, path: join(rendersIn(path), row.file) })
          );
          const edit = rows.length > 0 ? editOf(path) : null;
          return {
            exports,
            isExported: rows.some(
              (row, index) => row.edit === edit && exports[index]?.missing === false
            ),
          };
        },
        newFile: (projectPath, name) => {
          const folder = rendersIn(projectPath);
          mkdirSync(folder, { recursive: true });
          return freeFile(folder, fileNameOf(name) || "Edit");
        },
        add: Effect.fn("Versions.add")(function* (projectId, { path, ...created }) {
          const id = crypto.randomUUID();
          const [latest] = rowsOf(projectId);
          database
            .insert(videoExports)
            .values({
              ...created,
              id,
              projectId,
              version: (latest?.version ?? 0) + 1,
              file: basename(path),
              createdAt: Date.now(),
            })
            .run();
          yield* shellChanged;
          return id;
        }),
        rename: Effect.fn("Versions.rename")(function* (exportId, given) {
          const { path, file } = yield* get(exportId);
          const name = fileNameOf(given);
          const nextFile = `${name}${extension}`;
          if (name === "" || nextFile === file) {
            return;
          }
          const nextPath = join(path, "..", nextFile);
          if (existsSync(nextPath) && !isSameFile(nextPath, path)) {
            return yield* new BowerError({ message: "Another export has that name" });
          }
          yield* attempt(() => renameSync(path, nextPath), "The export could not be renamed");
          database
            .update(videoExports)
            .set({ file: nextFile })
            .where(eq(videoExports.id, exportId))
            .run();
          yield* shellChanged;
        }),
        remove: Effect.fn("Versions.remove")(function* (exportId) {
          const { path } = yield* get(exportId);
          yield* attempt(() => rmSync(path, { force: true }), "The export could not be deleted");
          database.delete(videoExports).where(eq(videoExports.id, exportId)).run();
          yield* shellChanged;
        }),
      });
    })
  );
}
