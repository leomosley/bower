import type { ChatContent, ChatItem } from "@b0wer/contracts";
import { eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { Changes } from "../changes.ts";
import { Database } from "../database.ts";
import { chatItems } from "../schema.ts";

const settled = (content: ChatContent): ChatContent => {
  switch (content._tag) {
    case "Turn":
      return content.endedAt === null
        ? { ...content, endedAt: Date.now(), stopped: true }
        : content;
    case "Activity":
      return content.status === "running" ? { ...content, status: "failed" } : content;
    case "Approval":
      return content.decision === null ? { ...content, decision: "denied" } : content;
    case "Questions":
      return content.answers === null ? { ...content, answers: {} } : content;
    default:
      return content;
  }
};

export class Chat extends Context.Service<
  Chat,
  {
    readonly items: (projectId: string) => ReadonlyArray<ChatItem>;
    readonly add: (projectId: string, content: ChatContent) => Effect.Effect<ChatItem>;
    readonly update: (projectId: string, item: ChatItem) => Effect.Effect<void>;
    readonly preview: (projectId: string, item: ChatItem) => Effect.Effect<void>;
    readonly settle: (projectId: string) => Effect.Effect<void>;
  }
>()("bower/Chat") {
  static readonly layer = Layer.effect(
    Chat,
    Effect.gen(function* () {
      const database = yield* Database;
      const { publish } = yield* Changes;

      const items = (projectId: string): ReadonlyArray<ChatItem> =>
        database
          .select({
            id: chatItems.id,
            createdAt: chatItems.createdAt,
            content: chatItems.content,
          })
          .from(chatItems)
          .where(eq(chatItems.projectId, projectId))
          .orderBy(chatItems.position)
          .all();

      const preview = (projectId: string, item: ChatItem) =>
        publish(projectId, { _tag: "ChatItem", item });

      const update = (projectId: string, item: ChatItem) =>
        Effect.sync(() =>
          database
            .update(chatItems)
            .set({ content: item.content })
            .where(eq(chatItems.id, item.id))
            .run()
        ).pipe(Effect.andThen(preview(projectId, item)));

      const settle = Effect.fn("Chat.settle")(function* (projectId: string) {
        const unfinished = items(projectId)
          .map((item) => ({ item, content: settled(item.content) }))
          .filter(({ item, content }) => item.content !== content);
        yield* Effect.forEach(unfinished, ({ item, content }) =>
          update(projectId, { ...item, content })
        );
      });

      const projectIds = database
        .selectDistinct({ projectId: chatItems.projectId })
        .from(chatItems)
        .all();
      yield* Effect.forEach(projectIds, ({ projectId }) => settle(projectId));

      return Chat.of({
        items,
        update,
        preview,
        settle,
        add: Effect.fn("Chat.add")(function* (projectId, content) {
          const item = { id: crypto.randomUUID(), createdAt: Date.now(), content };
          database
            .insert(chatItems)
            .values({ ...item, projectId })
            .run();
          yield* preview(projectId, item);
          return item;
        }),
      });
    })
  );
}
