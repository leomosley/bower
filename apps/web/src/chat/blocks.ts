import type { ChatContent, ChatItem } from "@b0wer/contracts";

type Tag = ChatContent["_tag"];
export type ContentOf<Name extends Tag> = Extract<ChatContent, { readonly _tag: Name }>;
export type StepContent = Exclude<ChatContent, ContentOf<"User" | "Turn" | "Marker">>;

export interface Step {
  readonly id: string;
  readonly content: StepContent;
}

export type ChatBlock =
  | { readonly type: "user"; readonly id: string; readonly content: ContentOf<"User"> }
  | { readonly type: "marker"; readonly id: string; readonly content: ContentOf<"Marker"> }
  | {
      readonly type: "turn";
      readonly id: string;
      readonly startedAt: number;
      readonly content: ContentOf<"Turn">;
      readonly steps: ReadonlyArray<Step>;
    };

const withStep = (blocks: ReadonlyArray<ChatBlock>, step: Step): ReadonlyArray<ChatBlock> => {
  const index = blocks.findLastIndex(({ type }) => type === "turn");
  const turn = blocks[index];
  return turn?.type === "turn"
    ? blocks.with(index, { ...turn, steps: [...turn.steps, step] })
    : blocks;
};

export const blocksOf = (items: ReadonlyArray<ChatItem>): ReadonlyArray<ChatBlock> =>
  items.reduce<ReadonlyArray<ChatBlock>>((blocks, { id, createdAt, content }) => {
    switch (content._tag) {
      case "User":
        return [...blocks, { type: "user", id, content }];
      case "Marker":
        return [...blocks, { type: "marker", id, content }];
      case "Turn":
        return [...blocks, { type: "turn", id, startedAt: createdAt, content, steps: [] }];
      default:
        return withStep(blocks, { id, content });
    }
  }, []);

export const splitReply = (
  steps: ReadonlyArray<Step>
): { readonly work: ReadonlyArray<Step>; readonly reply: ReadonlyArray<Step> } => {
  const replyStart = steps.findLastIndex(({ content }) => content._tag !== "Assistant") + 1;
  return { work: steps.slice(0, replyStart), reply: steps.slice(replyStart) };
};
