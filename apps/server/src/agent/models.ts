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
  { id: "claude-sonnet-5-5", name: "Sonnet 5.5", description: "" },
  { id: "claude-haiku-5-5", name: "Haiku 5.5", description: "" },
  { id: "claude-fable-5-2", name: "Fable 5.2", description: "" },
];

export const modelsFrom = (
  supported: ReadonlyArray<
    Pick<ModelInfo, "value" | "resolvedModel" | "displayName" | "description">
  >
): ReadonlyArray<AgentModel> => [
  defaultModel,
  ...supported
    .filter(
      ({ value, resolvedModel }) =>
        value !== claudeDefaultId && (resolvedModel ?? value) !== defaultModel.id
    )
    .map(({ value, displayName, description }) => ({ id: value, name: displayName, description })),
];

export const modelIdFor = (chosen: string | null): string =>
  chosen === null || chosen === claudeDefaultId ? defaultModel.id : chosen;
