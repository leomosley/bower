import { expect, test } from "bun:test";
import { defaultModel, modelIdFor, modelsFrom } from "../src/agent/models.ts";

const row = (value: string, resolvedModel: string) => ({
  value,
  resolvedModel,
  displayName: value,
  description: "",
});

test("the default model comes first and is listed once", () => {
  const models = modelsFrom([
    row("default", "claude-opus-5-5"),
    row("opus", defaultModel.id),
    row("sonnet", "claude-sonnet-5-5"),
  ]);
  expect(models.map(({ id }) => id)).toEqual([defaultModel.id, "sonnet"]);
});

test("a project without its own model uses the default model", () => {
  expect([null, "default", "sonnet"].map(modelIdFor)).toEqual([
    defaultModel.id,
    defaultModel.id,
    "sonnet",
  ]);
});
