import {
  BowerError,
  defaultLayout,
  type Layout,
  type NewProject,
  type Notice,
  type ProjectSummary,
  type Work,
} from "@b0wer/contracts";
import { eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { Changes } from "../changes.ts";
import { BowerConfig } from "../config.ts";
import { Database } from "../database.ts";
import { pickPaths } from "../dialogs.ts";
import { Media } from "../media/media.ts";
import { projects } from "../schema.ts";
import { makeContentShapes } from "./content-shapes.ts";
import { groupOf, resolveGroup } from "./groups.ts";
import { fileNameOf, firstProjectName, nextProjectName, sameName } from "./names.ts";
import { RuntimeFiles } from "./runtime-files.ts";
import { Versions } from "./versions.ts";

export type Project = typeof projects.$inferSelect;
type Worker = "agent" | "outside" | "export";
type Changeable = Partial<
  Pick<Project, "layout" | "model" | "sessionId" | "notice" | "finished" | "movedAt">
>;

export const compositionFile = ({ path }: Pick<Project, "path">): string =>
  join(path, "index.html");

export const isMissing = ({ path }: Pick<Project, "path">): boolean =>
  !existsSync(compositionFile({ path }));

export class Projects extends Context.Service<
  Projects,
  {
    readonly list: () => ReadonlyArray<ProjectSummary>;
    readonly get: (projectId: string) => Effect.Effect<Project, BowerError>;
    readonly create: (wanted: NewProject) => Effect.Effect<string, BowerError>;
    readonly move: (projectId: string, group: string | null) => Effect.Effect<void, BowerError>;
    readonly rename: (projectId: string, name: string) => Effect.Effect<void, BowerError>;
    readonly setFinished: (projectId: string, finished: boolean) => Effect.Effect<void, BowerError>;
    readonly setLayout: (projectId: string, layout: Layout) => Effect.Effect<void>;
    readonly setModel: (projectId: string, model: string) => Effect.Effect<void>;
    readonly setSession: (projectId: string, sessionId: string | null) => Effect.Effect<void>;
    readonly setNotice: (projectId: string, notice: Notice | null) => Effect.Effect<void>;
    readonly setWork: (projectId: string, worker: Worker, work: Work | null) => Effect.Effect<void>;
    readonly contentChanged: (projectId: string) => Effect.Effect<void>;
    readonly locate: (projectId: string) => Effect.Effect<void, BowerError>;
  }
>()("bower/Projects") {
  static readonly layer = Layer.effect(
    Projects,
    Effect.gen(function* () {
      const database = yield* Database;
      const { projectsFolder } = yield* BowerConfig;
      const { shellChanged } = yield* Changes;
      const runtimeFiles = yield* RuntimeFiles;
      const media = yield* Media;
      const versions = yield* Versions;
      const contentShapeOf = makeContentShapes();
      const working = new Map<string, Partial<Record<Worker, Work>>>();

      const all = () => database.select().from(projects).all();

      const get = (projectId: string) =>
        Effect.fromNullishOr(
          database.select().from(projects).where(eq(projects.id, projectId)).get()
        ).pipe(Effect.mapError(() => new BowerError({ message: "That project does not exist" })));

      const change = (projectId: string, values: Changeable) =>
        Effect.sync(() =>
          database.update(projects).set(values).where(eq(projects.id, projectId)).run()
        ).pipe(Effect.andThen(shellChanged));

      const workOf = (projectId: string): Work | null => {
        const work = working.get(projectId);
        return work?.agent ?? work?.outside ?? work?.export ?? null;
      };

      const toSummary = ({ sessionId: _, ...project }: Project): ProjectSummary => ({
        ...project,
        group: groupOf(projectsFolder, project.path),
        missing: isMissing(project),
        work: workOf(project.id),
        media: [...media.linksOf(project.id)].map(([id, src]) => ({ id, src })),
        content: contentShapeOf(compositionFile(project)),
        ...versions.of(project),
      });

      const namesIn = (group: string | null, exceptId?: string): ReadonlyArray<string> =>
        all()
          .filter(({ id, path }) => id !== exceptId && groupOf(projectsFolder, path) === group)
          .map(({ name }) => name);

      const requireFreeName = (name: string, group: string | null, projectId?: string) =>
        namesIn(group, projectId).some((other) => sameName(other, name))
          ? Effect.fail(
              new BowerError({
                message: group
                  ? `Another project in ${group} has that name`
                  : "Another project has that name",
              })
            )
          : Effect.void;

      const nameFor = Effect.fn("Projects.nameFor")(function* (
        given: string | undefined,
        group: string | null,
        source: Project | null
      ) {
        if (given === undefined) {
          return nextProjectName(namesIn(group), source ? `${source.name} copy` : firstProjectName);
        }
        const name = given.trim();
        if (name === "") {
          return yield* new BowerError({ message: "A project needs a name" });
        }
        yield* requireFreeName(name, group);
        return name;
      });

      const requireSource = Effect.fn("Projects.requireSource")(function* (projectId: string) {
        const source = yield* get(projectId);
        if (isMissing(source)) {
          return yield* new BowerError({ message: `The files of ${source.name} are missing` });
        }
        return source;
      });

      const freeFolder = (parent: string, wanted: string, id: string): string => {
        const shortId = id.slice(0, 8);
        const named = join(parent, fileNameOf(wanted) || `project-${shortId}`);
        return existsSync(named) ? `${named}-${shortId}` : named;
      };

      const create = Effect.fn("Projects.create")(function* (wanted: NewProject) {
        const source = wanted.from ? yield* requireSource(wanted.from) : null;
        const group =
          wanted.group === undefined ? null : yield* resolveGroup(projectsFolder, wanted.group);
        const name = yield* nameFor(wanted.name, group, source);
        const id = crypto.randomUUID();
        const hasChosenName = wanted.name !== undefined || source !== null;
        const path = freeFolder(join(projectsFolder, group ?? ""), hasChosenName ? name : "", id);
        const writeFiles = source
          ? runtimeFiles.copy(source.path, path)
          : runtimeFiles.create(path);
        yield* writeFiles.pipe(
          Effect.tapError(() => Effect.sync(() => rmSync(path, { recursive: true, force: true })))
        );
        const now = Date.now();
        database
          .insert(projects)
          .values({
            id,
            path,
            name,
            changedAt: now,
            movedAt: now,
            layout: defaultLayout,
          })
          .run();
        if (source) {
          media.copyLinks(source.id, id);
        }
        yield* shellChanged;
        return id;
      });

      const move = Effect.fn("Projects.move")(function* (projectId: string, given: string | null) {
        const project = yield* requireSource(projectId);
        const group = given === null ? null : yield* resolveGroup(projectsFolder, given);
        if (group === groupOf(projectsFolder, project.path)) {
          return;
        }
        if (workOf(projectId)) {
          return yield* new BowerError({ message: "You can move this once it stops working" });
        }
        yield* requireFreeName(project.name, group, projectId);
        const path = freeFolder(
          join(projectsFolder, group ?? ""),
          basename(project.path),
          projectId
        );
        yield* Effect.try({
          try: () => {
            mkdirSync(dirname(path), { recursive: true });
            renameSync(project.path, path);
          },
          catch: () => new BowerError({ message: `${project.name} could not be moved` }),
        });
        database.update(projects).set({ path }).where(eq(projects.id, projectId)).run();
        yield* shellChanged;
      });

      const rename = Effect.fn("Projects.rename")(function* (projectId: string, given: string) {
        const name = given.trim();
        if (name === "") {
          return;
        }
        const { path } = yield* get(projectId);
        yield* requireFreeName(name, groupOf(projectsFolder, path), projectId);
        database.update(projects).set({ name }).where(eq(projects.id, projectId)).run();
        yield* shellChanged;
      });

      const setFinished = Effect.fn("Projects.setFinished")(function* (
        projectId: string,
        finished: boolean
      ) {
        if (finished && workOf(projectId)) {
          return yield* new BowerError({ message: "You can finish this once it stops working" });
        }
        yield* change(projectId, {
          finished,
          movedAt: Date.now(),
          ...(finished ? { notice: null } : {}),
        });
      });

      const setWork = Effect.fn("Projects.setWork")(function* (
        projectId: string,
        worker: Worker,
        work: Work | null
      ) {
        const { [worker]: _, ...others } = working.get(projectId) ?? {};
        working.set(projectId, work ? { ...others, [worker]: work } : others);
        yield* change(projectId, { movedAt: Date.now() });
      });

      const contentChanged = Effect.fn("Projects.contentChanged")(function* (projectId: string) {
        const project = yield* Effect.orDie(get(projectId));
        const now = Date.now();
        database
          .update(projects)
          .set({
            changedAt: now,
            finished: false,
            movedAt: project.finished ? now : project.movedAt,
          })
          .where(eq(projects.id, projectId))
          .run();
        yield* shellChanged;
      });

      const locate = Effect.fn("Projects.locate")(function* (projectId: string) {
        const { name } = yield* get(projectId);
        const [path] = yield* pickPaths("folder", `Find ${name}`);
        if (!path) {
          return;
        }
        if (isMissing({ path })) {
          return yield* new BowerError({ message: "That folder is not a bower project" });
        }
        if (all().some((project) => project.id !== projectId && project.path === path)) {
          return yield* new BowerError({ message: "Another project already uses that folder" });
        }
        yield* requireFreeName(name, groupOf(projectsFolder, path), projectId);
        database.update(projects).set({ path }).where(eq(projects.id, projectId)).run();
        yield* shellChanged;
      });

      return Projects.of({
        list: () => all().map(toSummary),
        get,
        create,
        move,
        rename,
        setFinished,
        setLayout: (projectId, layout) => change(projectId, { layout }),
        setModel: (projectId, model) => change(projectId, { model }),
        setSession: (projectId, sessionId) => change(projectId, { sessionId }),
        setNotice: (projectId, notice) => change(projectId, { notice }),
        setWork,
        contentChanged,
        locate,
      });
    })
  );
}
