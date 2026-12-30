import { expect, test } from "bun:test";
import { defaultModel, modelIdFor, modelsFrom } from "../src/agent/models.ts";

const row = (value: string, displayName: string) => ({ value, displayName, description: "" });

const models = modelsFrom([
  row("default", "Default (recommended)"),
  row("opus", "Opus 5.5"),
  row("sonnet", "Sonnet 5.5"),
  row("claude-sonnet-5", "Sonnet 5"),
  row("claude-opus-5", "Opus 5"),
]);

test("only the newest model of each family is listed, with the default first", () => {
  expect(models.map(({ id }) => id)).toEqual([defaultModel.id, "sonnet"]);
});

test("a project without a listed model uses the default model", () => {
  expect([null, "claude-sonnet-5", "sonnet"].map((chosen) => modelIdFor(chosen, models))).toEqual([
    defaultModel.id,
    defaultModel.id,
    "sonnet",
  ]);
});
