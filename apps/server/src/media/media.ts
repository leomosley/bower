import { BowerError, type DroppedFile, type MediaItem } from "@b0wer/contracts";
import { mediaFolder as linkFolder } from "@b0wer/composition";
import { and, eq } from "drizzle-orm";
import { Context, Effect, Layer, Schedule } from "effect";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, extname, join } from "node:path";
import { Changes } from "../changes.ts";
import { BowerConfig } from "../config.ts";
import { Database } from "../database.ts";
import { pickPaths } from "../dialogs.ts";
import { media, projectMedia, projects } from "../schema.ts";
import { findDroppedFiles } from "./find-files.ts";
import { filesToRead } from "./folder-files.ts";
import { probeMedia } from "./probe.ts";

export type StoredMedia = typeof media.$inferSelect;

export interface ProjectFolder {
  readonly id: string;
  readonly path: string;
}

const linkExists = (path: string): boolean => {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
};

const freeLinkName = (folder: string, name: string, number = 1): string => {
  const extension = extname(name);
  const stem = basename(name, extension).replaceAll(/[^a-zA-Z0-9_-]+/g, "-") || "file";
  const suffix = number === 1 ? "" : `-${number}`;
  const candidate = `${stem}${suffix}${extension.toLowerCase()}`;
  return linkExists(join(folder, candidate)) ? freeLinkName(folder, name, number + 1) : candidate;
};

const replaceLink = (target: string, link: string): void => {
  rmSync(link, { force: true });
  symlinkSync(target, link);
};

const toItem = ({ codec: _, forgotten: __, addedAt: ___, ...item }: StoredMedia): MediaItem => ({
  ...item,
  missing: !existsSync(item.path),
});

export class Media extends Context.Service<
  Media,
  {
    readonly list: () => ReadonlyArray<MediaItem>;
    readonly find: (mediaId: string) => StoredMedia | undefined;
    readonly findByLink: (projectId: string, src: string) => StoredMedia | undefined;
    readonly linksOf: (projectId: string) => ReadonlyMap<string, string>;
    readonly add: (
      paths: ReadonlyArray<string>
    ) => Effect.Effect<ReadonlyArray<string>, BowerError>;
    readonly pick: Effect.Effect<ReadonlyArray<string>, BowerError>;
    readonly addDropped: (files: ReadonlyArray<DroppedFile>) => Effect.Effect<
      {
        readonly mediaIds: ReadonlyArray<string>;
        readonly notFound: ReadonlyArray<DroppedFile>;
      },
      BowerError
    >;
    readonly link: (
      project: ProjectFolder,
      mediaIds: ReadonlyArray<string>
    ) => Effect.Effect<void, BowerError>;
    readonly copyLinks: (fromProjectId: string, toProjectId: string) => void;
    readonly unlink: (project: ProjectFolder, mediaId: string) => Effect.Effect<void>;
    readonly locate: (mediaId: string) => Effect.Effect<void, BowerError>;
    readonly forget: (mediaId: string) => Effect.Effect<void>;
  }
>()("bower/Media") {
  static readonly layer = Layer.effect(
    Media,
    Effect.gen(function* () {
      const database = yield* Database;
      const { mediaFolder } = yield* BowerConfig;
      const { shellChanged } = yield* Changes;

      const find = (mediaId: string) =>
        database.select().from(media).where(eq(media.id, mediaId)).get();

      const stored = () =>
        database
          .select()
          .from(media)
          .where(eq(media.forgotten, false))
          .orderBy(media.addedAt)
          .all();

      const requireMedia = (mediaId: string) =>
        Effect.fromNullishOr(find(mediaId)).pipe(
          Effect.mapError(() => new BowerError({ message: "That file is not in the media store" }))
        );

      const addOne = Effect.fn("Media.addOne")(function* (given: string) {
        const path = yield* Effect.try({
          try: () => realpathSync(given),
          catch: () => new BowerError({ message: `There is no file at ${given}` }),
        });
        const known = database.select().from(media).where(eq(media.path, path)).get();
        if (known) {
          database.update(media).set({ forgotten: false }).where(eq(media.id, known.id)).run();
          return known.id;
        }
        const facts = yield* probeMedia(path);
        const id = crypto.randomUUID();
        database
          .insert(media)
          .values({ id, path, name: basename(path), addedAt: Date.now(), ...facts })
          .run();
        return id;
      });

      const add = Effect.fn("Media.add")(function* (paths: ReadonlyArray<string>) {
        const results = yield* Effect.forEach(paths, (path) => Effect.result(addOne(path)), {
          concurrency: 4,
        });
        yield* shellChanged;
        const failure = results.find((result) => result._tag === "Failure");
        const mediaIds = results.flatMap((result) =>
          result._tag === "Success" ? [result.success] : []
        );
        if (failure && mediaIds.length === 0) {
          return yield* failure.failure;
        }
        return mediaIds;
      });

      const addDropped = Effect.fn("Media.addDropped")(function* (
        files: ReadonlyArray<DroppedFile>
      ) {
        const known = stored().map(({ path }) => dirname(path));
        const found = yield* Effect.promise(() =>
          findDroppedFiles([mediaFolder, ...known, homedir()], files)
        );
        const mediaIds = found.size === 0 ? [] : yield* add([...found.values()]);
        return { mediaIds, notFound: files.filter((file) => !found.has(file)) };
      });

      const linksOf = (projectId: string): ReadonlyMap<string, string> =>
        new Map(
          database
            .select({ mediaId: projectMedia.mediaId, src: projectMedia.src })
            .from(projectMedia)
            .where(eq(projectMedia.projectId, projectId))
            .orderBy(projectMedia.addedAt)
            .all()
            .map(({ mediaId, src }) => [mediaId, src])
        );

      const link = Effect.fn("Media.link")(function* (
        project: ProjectFolder,
        mediaIds: ReadonlyArray<string>
      ) {
        const existing = linksOf(project.id);
        const folder = join(project.path, linkFolder);
        mkdirSync(folder, { recursive: true });
        const files = yield* Effect.forEach(
          mediaIds.filter((id) => !existing.has(id)),
          requireMedia
        );
        files.forEach((file, index) => {
          const name = freeLinkName(folder, file.name);
          symlinkSync(file.path, join(folder, name));
          database
            .insert(projectMedia)
            .values({
              projectId: project.id,
              mediaId: file.id,
              src: `${linkFolder}/${name}`,
              addedAt: Date.now() + index,
            })
            .run();
        });
        yield* shellChanged;
      });

      const copyLinks = (fromProjectId: string, toProjectId: string): void =>
        database
          .select()
          .from(projectMedia)
          .where(eq(projectMedia.projectId, fromProjectId))
          .all()
          .forEach((row) =>
            database
              .insert(projectMedia)
              .values({ ...row, projectId: toProjectId })
              .run()
          );

      const unlink = Effect.fn("Media.unlink")(function* (project: ProjectFolder, mediaId: string) {
        const src = linksOf(project.id).get(mediaId);
        if (src) {
          rmSync(join(project.path, src), { force: true });
        }
        database
          .delete(projectMedia)
          .where(and(eq(projectMedia.projectId, project.id), eq(projectMedia.mediaId, mediaId)))
          .run();
        yield* shellChanged;
      });

      const locate = Effect.fn("Media.locate")(function* (mediaId: string) {
        const file = yield* requireMedia(mediaId);
        const [chosen] = yield* pickPaths("file", `Find ${file.name}`);
        if (!chosen) {
          return;
        }
        const path = realpathSync(chosen);
        const taken = database.select().from(media).where(eq(media.path, path)).get();
        if (taken && taken.id !== mediaId) {
          return yield* new BowerError({ message: `${taken.name} is already in the media store` });
        }
        const facts = yield* probeMedia(path);
        database
          .update(media)
          .set({ path, name: basename(path), ...facts })
          .where(eq(media.id, mediaId))
          .run();
        database
          .select({ folder: projects.path, src: projectMedia.src })
          .from(projectMedia)
          .innerJoin(projects, eq(projects.id, projectMedia.projectId))
          .where(eq(projectMedia.mediaId, mediaId))
          .all()
          .filter(({ folder }) => existsSync(folder))
          .forEach(({ folder, src }) => replaceLink(path, join(folder, src)));
        yield* shellChanged;
      });

      const forget = Effect.fn("Media.forget")(function* (mediaId: string) {
        database.update(media).set({ forgotten: true }).where(eq(media.id, mediaId)).run();
        database.delete(projectMedia).where(eq(projectMedia.mediaId, mediaId)).run();
        yield* shellChanged;
      });

      const failedVersions = new Map<string, number>();
      const scanMediaFolder = Effect.fn("Media.scan")(function* () {
        const known = new Set(
          database
            .select({ path: media.path })
            .from(media)
            .all()
            .map(({ path }) => path)
        );
        const files = readdirSync(mediaFolder, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
          .map((entry) => join(entry.parentPath, entry.name))
          .filter((path) => !known.has(realpathSync(path)))
          .map((path) => ({ path, changedAt: statSync(path).ctimeMs }));
        const ready = filesToRead(files, failedVersions, Date.now());
        yield* Effect.forEach(ready, ({ path, changedAt }) =>
          add([path]).pipe(
            Effect.catch(() =>
              Effect.sync(() => {
                failedVersions.set(path, changedAt);
              })
            )
          )
        );
      });

      const presence = { missing: "" };
      const checkMissing = Effect.fn("Media.checkMissing")(function* () {
        const paths = [
          ...stored().map(({ path }) => path),
          ...database
            .select({ path: projects.path })
            .from(projects)
            .all()
            .map(({ path }) => path),
        ];
        const missing = paths.filter((path) => !existsSync(path)).join("\n");
        if (missing !== presence.missing) {
          presence.missing = missing;
          yield* shellChanged;
        }
      });

      yield* Effect.all([scanMediaFolder(), checkMissing()]).pipe(
        Effect.catchCause((cause) => Effect.logWarning("Could not check the media folder", cause)),
        Effect.repeat(Schedule.spaced("2 seconds")),
        Effect.forkScoped
      );

      return Media.of({
        list: () => stored().map(toItem),
        find,
        findByLink: (projectId, src) => {
          const entry = [...linksOf(projectId)].find(([, linked]) => linked === src);
          return entry ? find(entry[0]) : undefined;
        },
        linksOf,
        add,
        pick: pickPaths("files", "Add media").pipe(Effect.flatMap(add)),
        addDropped,
        link,
        copyLinks,
        unlink,
        locate,
        forget,
      });
    })
  );
}
