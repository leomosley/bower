import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { Cause, Effect } from "effect";
import { z } from "zod";
import {
  type Definition,
  type OperationName,
  sharedOperations,
} from "../operations/definitions.ts";
import { LookedFrames } from "../operations/handlers.ts";
import { inputSchemaOf } from "../operations/input-schema.ts";
import type { Operations } from "../operations/operations.ts";

type Content =
  { type: "text"; text: string } | { type: "image"; data: string; mimeType: "image/jpeg" };

const contentOf = (result: unknown): Array<Content> =>
  result instanceof LookedFrames
    ? result.frames.flatMap(({ time, jpeg }): ReadonlyArray<Content> => [
        { type: "text", text: `${time}s` },
        { type: "image", data: jpeg, mimeType: "image/jpeg" },
      ])
    : [{ type: "text", text: JSON.stringify(result) ?? "" }];

const explain = (error: unknown): string =>
  error instanceof Error ? error.message : "That did not work";

const zodShapeOf = (definition: Pick<Definition, "input">): z.ZodRawShape => {
  const { fields, required, definitions } = inputSchemaOf(definition);
  return Object.fromEntries(
    Object.entries(fields).map(([name, field]) => {
      const schema = z.fromJSONSchema({ ...field, $defs: definitions } as Parameters<
        typeof z.fromJSONSchema
      >[0]);
      return [name, required.includes(name) ? schema : schema.optional()];
    })
  );
};

export const makeTools = (projectId: string, operations: Operations["Service"]) => {
  const run = async (name: OperationName, input: unknown) => {
    const exit = await Effect.runPromiseExit(operations.run(name, projectId, input));
    return exit._tag === "Success"
      ? { content: contentOf(exit.value) }
      : { content: contentOf(explain(Cause.squash(exit.cause))), isError: true };
  };
  const names = Object.keys(sharedOperations) as ReadonlyArray<keyof typeof sharedOperations>;
  return createSdkMcpServer({
    name: "bower",
    version: "1.0.0",
    tools: names.map((name) => {
      const definition = sharedOperations[name];
      return tool(name, definition.description, zodShapeOf(definition), (input) =>
        run(name, input)
      );
    }),
  });
};
