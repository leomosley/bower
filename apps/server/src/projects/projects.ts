import {
  BowerError,
  defaultLayout,
  type Layout,
  type Notice,
  type PermissionLevel,
  type ProjectSummary,
  type Work,
} from "@b0wer/contracts";
import { eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Changes } from "../changes.ts";
import { BowerConfig } from "../config.ts";
import { Database } from "../database.ts";
import { pickPaths } from "../dialogs.ts";
import { Media } from "../media/media.ts";
import { projects } from "../schema.ts";
import { makeContentShapes } from "./content-shapes.ts";
import { nextProjectName, sameName } from "./names.ts";
import { RuntimeFiles } from "./runtime-files.ts";

export type Project = typeof projects.$inferSelect;
type Worker = "agent" | "export";
type Changeable = Partial<
  Pick<Project, "layout" | "model" | "permission" | "sessionId" | "notice" | "finished" | "movedAt">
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
    readonly create: Effect.Effect<string, BowerError>;
    readonly rename: (projectId: string, name: string) => Effect.Effect<void, BowerError>;
    readonly setFinished: (projectId: string, finished: boolean) => Effect.Effect<void, BowerError>;
    readonly setLayout: (projectId: string, layout: Layout) => Effect.Effect<void>;
    readonly setModel: (projectId: string, model: string) => Effect.Effect<void>;
    readonly setPermission: (projectId: string, permission: PermissionLevel) => Effect.Effect<void>;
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
        return work?.agent ?? work?.export ?? null;
      };

      const toSummary = ({ sessionId: _, ...project }: Project): ProjectSummary => ({
        ...project,
        missing: isMissing(project),
        work: workOf(project.id),
        media: [...media.linksOf(project.id)].map(([id, src]) => ({ id, src })),
        content: contentShapeOf(compositionFile(project)),
      });

      const create = Effect.gen(function* () {
        const id = crypto.randomUUID();
        const path = join(projectsFolder, `project-${id.slice(0, 8)}`);
        yield* runtimeFiles.create(path);
        const now = Date.now();
        database
          .insert(projects)
          .values({
            id,
            path,
            name: nextProjectName(all().map(({ name }) => name)),
            changedAt: now,
            movedAt: now,
            layout: defaultLayout,
          })
          .run();
        yield* shellChanged;
        return id;
      });

      const rename = Effect.fn("Projects.rename")(function* (projectId: string, given: string) {
        const name = given.trim();
        if (name === "") {
          return;
        }
        if (all().some((project) => project.id !== projectId && sameName(project.name, name))) {
          return yield* new BowerError({ message: "Another project has that name" });
        }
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
        database.update(projects).set({ path }).where(eq(projects.id, projectId)).run();
        yield* shellChanged;
      });

      return Projects.of({
        list: () => all().map(toSummary),
        get,
        create,
        rename,
        setFinished,
        setLayout: (projectId, layout) => change(projectId, { layout }),
        setModel: (projectId, model) => change(projectId, { model }),
        setPermission: (projectId, permission) => change(projectId, { permission }),
        setSession: (projectId, sessionId) => change(projectId, { sessionId }),
        setNotice: (projectId, notice) => change(projectId, { notice }),
        setWork,
        contentChanged,
        locate,
      });
    })
  );
}
