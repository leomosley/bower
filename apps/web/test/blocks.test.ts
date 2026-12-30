import type { ChatContent, ChatItem } from "@b0wer/contracts";
import { expect, test } from "bun:test";
import { blocksOf, splitReply } from "../src/chat/blocks.ts";

const item = (id: string, content: ChatContent): ChatItem => ({ id, createdAt: 0, content });
const said = (text: string): ChatContent => ({ _tag: "Assistant", text });
const user: ChatContent = { _tag: "User", text: "hi", mediaIds: [] };
const turn: ChatContent = { _tag: "Turn", endedAt: null, stopped: false, error: null };
const activity: ChatContent = { _tag: "Activity", title: "Read", detail: "", status: "done" };

test("a message sent while the agent works does not split its turn", () => {
  const blocks = blocksOf([
    item("ask", user),
    item("turn", turn),
    item("before", said("one")),
    item("queued", user),
    item("after", said("two")),
  ]);
  expect(blocks.map(({ id }) => id)).toEqual(["ask", "turn", "queued"]);
  const [, first] = blocks;
  expect(first?.type === "turn" && first.steps.map(({ id }) => id)).toEqual(["before", "after"]);
});

test("the reply is what the agent says after its last action", () => {
  const { work, reply } = splitReply([
    { id: "thinking", content: said("Let me look") },
    { id: "read", content: activity },
    { id: "answer", content: said("Done") },
  ]);
  expect(work.map(({ id }) => id)).toEqual(["thinking", "read"]);
  expect(reply.map(({ id }) => id)).toEqual(["answer"]);
});
