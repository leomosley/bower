import { BowerError } from "@b0wer/contracts";
import { Context, Effect, Layer, Schema } from "effect";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Media } from "../media/media.ts";
import { Editor } from "../projects/editor.ts";
import { Exports } from "../projects/exports.ts";
import { findProject } from "../projects/find-project.ts";
import { Projects } from "../projects/projects.ts";
import { Settings } from "../settings.ts";
import {
  allOperations,
  isOperation,
  needsProject,
  type Operation,
  type OperationName,
} from "./definitions.ts";
import { LookedFrames, makeBowerHandlers, makeProjectHandlers } from "./handlers.ts";
import { OutsideWork } from "./outside-work.ts";

type AnyHandler = (...given: ReadonlyArray<unknown>) => Effect.Effect<unknown, BowerError>;

const saveFrames = ({ frames }: LookedFrames) => {
  const folder = mkdtempSync(join(tmpdir(), "bower-frames-"));
  return frames.map(({ time, jpeg }) => {
    const file = join(folder, `${time}s.jpg`);
    writeFileSync(file, Buffer.from(jpeg, "base64"));
    return { time, file };
  });
};

export class Operations extends Context.Service<
  Operations,
  {
    readonly run: (
      name: OperationName,
      projectId: string,
      input: unknown
    ) => Effect.Effect<unknown, BowerError>;
    readonly runFromOutside: (
      name: string,
      project: string,
      input: unknown
    ) => Effect.Effect<unknown, BowerError>;
  }
>()("bower/Operations") {
  static readonly layer = Layer.effect(
    Operations,
    Effect.gen(function* () {
      const projects = yield* Projects;
      const editor = yield* Editor;
      const outsideWork = yield* OutsideWork;
      const services = {
        projects,
        editor,
        outsideWork,
        media: yield* Media,
        exports: yield* Exports,
        settings: yield* Settings,
      };
      const handlers = { ...makeProjectHandlers(services), ...makeBowerHandlers(services) };

      const run = Effect.fn("Operations.run")(function* (
        name: OperationName,
        projectId: string,
        given: unknown
      ) {
        const { input: schema }: Operation = allOperations[name];
        const input = yield* Schema.decodeUnknownEffect(schema)(given).pipe(
          Effect.mapError(({ message }) => new BowerError({ message }))
        );
        const handler = handlers[name] as AnyHandler;
        return yield* needsProject(name) ? handler(projectId, input) : handler(input);
      });

      const openProject = Effect.fn("Operations.openProject")(function* (project: string) {
        const projectId = yield* findProject(projects.list(), project);
        yield* outsideWork.heardFrom(projectId);
        yield* editor.readFiles(projectId);
        return projectId;
      });

      return Operations.of({
        run,
        runFromOutside: Effect.fn("Operations.runFromOutside")(function* (name, project, input) {
          if (!isOperation(name)) {
            return yield* new BowerError({ message: `There is no command called ${name}` });
          }
          const projectId = needsProject(name) ? yield* openProject(project) : "";
          const result = yield* run(name, projectId, input);
          return result instanceof LookedFrames ? saveFrames(result) : result;
        }),
      });
    })
  );
}
