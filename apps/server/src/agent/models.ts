import type { ModelInfo } from "@anthropic-ai/claude-agent-sdk";
import type { AgentModel } from "@b0wer/contracts";

const claudeDefaultId = "default";

export const defaultModel: AgentModel = {
  id: "claude-opus-5-6",
  name: "Opus 5.6",
  description: "For complex work and everyday tasks",
};

export const fallbackModels: ReadonlyArray<AgentModel> = [
  defaultModel,
  { id: "sonnet", name: "Sonnet 5.5", description: "" },
  { id: "fable", name: "Fable 5.2", description: "" },
  { id: "haiku", name: "Haiku 5.5", description: "" },
];

const familyOf = ({ name }: AgentModel): string => name.split(" ")[0] ?? name;

const newestOfEachFamily = (newestFirst: ReadonlyArray<AgentModel>): ReadonlyArray<AgentModel> =>
  newestFirst.filter(
    (model, index) =>
      newestFirst.findIndex((other) => familyOf(other) === familyOf(model)) === index
  );

export const modelsFrom = (
  supported: ReadonlyArray<Pick<ModelInfo, "value" | "displayName" | "description">>
): ReadonlyArray<AgentModel> =>
  newestOfEachFamily([
    defaultModel,
    ...supported
      .filter(({ value }) => value !== claudeDefaultId)
      .map(({ value, displayName, description }) => ({
        id: value,
        name: displayName,
        description,
      })),
  ]);

export const modelIdFor = (chosen: string | null, models: ReadonlyArray<AgentModel>): string =>
  models.find(({ id }) => id === chosen)?.id ?? defaultModel.id;
