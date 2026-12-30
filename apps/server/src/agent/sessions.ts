import {
  type CanUseTool,
  type PermissionMode,
  type PermissionResult,
  query,
  type SDKMessage,
} from "@anthropic-ai/claude-agent-sdk";
import {
  type Answer,
  BowerError,
  type ChatContent,
  type ChatItem,
  type PermissionLevel,
  Question,
  type WorkKind,
} from "@b0wer/contracts";
import { Context, Effect, Exit, FiberMap, Layer, Option, Schema } from "effect";
import { Media } from "../media/media.ts";
import { Editor } from "../projects/editor.ts";
import { Exports } from "../projects/exports.ts";
import { type Project, Projects } from "../projects/projects.ts";
import { Settings } from "../settings.ts";
import { describeTool, hiddenTools } from "./activity.ts";
import { Chat } from "./chat.ts";
import { Claude } from "./claude.ts";
import { modelIdFor } from "./models.ts";
import { agentInstructions } from "./instructions.ts";
import { changingTools, makeTools, readingTools } from "./tools.ts";

interface Message {
  readonly text: string;
  readonly mediaIds: ReadonlyArray<string>;
}

interface PendingRequest {
  readonly item: ChatItem;
  readonly projectId: string;
  readonly settle: (answer: Answer) => void;
}

const permissionModes: Readonly<Record<PermissionLevel, PermissionMode>> = {
  supervised: "default",
  acceptEdits: "acceptEdits",
  auto: "auto",
  full: "bypassPermissions",
};

const decodeQuestions = Schema.decodeUnknownOption(
  Schema.Struct({
    questions: Schema.Array(
      Schema.Struct({
        ...Question.fields,
        multiSelect: Schema.optionalKey(Schema.Boolean),
      })
    ),
  })
);

const previewEvery = 60;

type RunItem = <A>(work: Effect.Effect<A>) => Promise<A>;

const makeTranscript = (project: Project, chat: Chat["Service"], run: RunItem) => {
  const tools = new Map<string, ChatItem>();
  const speaking: { item: ChatItem | null; text: string; shownAt: number } = {
    item: null,
    text: "",
    shownAt: 0,
  };

  const withText = (item: ChatItem): ChatItem => ({
    ...item,
    content: { _tag: "Assistant", text: speaking.text },
  });

  const speak = async (added: string): Promise<void> => {
    speaking.text += added;
    if (speaking.text.trim() === "") {
      return;
    }
    if (!speaking.item) {
      speaking.item = await run(chat.add(project.id, { _tag: "Assistant", text: speaking.text }));
      return;
    }
    if (Date.now() - speaking.shownAt > previewEvery) {
      speaking.shownAt = Date.now();
      await run(chat.preview(project.id, withText(speaking.item)));
    }
  };

  const stopSpeaking = async (): Promise<void> => {
    if (speaking.item) {
      await run(chat.update(project.id, withText(speaking.item)));
    }
    speaking.item = null;
    speaking.text = "";
  };

  const startTool = async (id: string, name: string, input: unknown): Promise<void> => {
    if (hiddenTools.has(name)) {
      return;
    }
    const { title, detail } = describeTool(
      name,
      (input ?? {}) as Record<string, unknown>,
      project.path
    );
    tools.set(
      id,
      await run(chat.add(project.id, { _tag: "Activity", title, detail, status: "running" }))
    );
  };

  const endTool = async (id: string, failed: boolean): Promise<void> => {
    const item = tools.get(id);
    if (item?.content._tag !== "Activity") {
      return;
    }
    const status = failed ? "failed" : "done";
    await run(chat.update(project.id, { ...item, content: { ...item.content, status } }));
  };

  return { speak, stopSpeaking, startTool, endTool };
};

type TranscriptWriter = ReturnType<typeof makeTranscript>;

const writeStreamEvent = async (
  { event }: Extract<SDKMessage, { type: "stream_event" }>,
  transcript: TranscriptWriter
): Promise<void> => {
  if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
    return transcript.speak(event.delta.text);
  }
  if (event.type === "content_block_stop") {
    return transcript.stopSpeaking();
  }
};

const writeMessage = async (message: SDKMessage, transcript: TranscriptWriter): Promise<void> => {
  if ("parent_tool_use_id" in message && message.parent_tool_use_id) {
    return;
  }
  if (message.type === "stream_event") {
    return writeStreamEvent(message, transcript);
  }
  if (message.type === "assistant") {
    for (const block of message.message.content) {
      if (block.type === "tool_use") {
        await transcript.startTool(block.id, block.name, block.input);
      }
    }
    return;
  }
  if (message.type === "user" && Array.isArray(message.message.content)) {
    for (const block of message.message.content) {
      if (block.type === "tool_result") {
        await transcript.endTool(block.tool_use_id, block.is_error === true);
      }
    }
  }
};

export class Sessions extends Context.Service<
  Sessions,
  {
    readonly send: (projectId: string, message: Message) => Effect.Effect<void, BowerError>;
    readonly stop: (projectId: string) => Effect.Effect<void>;
    readonly clear: (projectId: string) => Effect.Effect<void, BowerError>;
    readonly compact: (projectId: string) => Effect.Effect<void, BowerError>;
    readonly answer: (itemId: string, answer: Answer) => Effect.Effect<void, BowerError>;
  }
>()("bower/Sessions") {
  static readonly layer = Layer.effect(
    Sessions,
    Effect.gen(function* () {
      const projects = yield* Projects;
      const media = yield* Media;
      const editor = yield* Editor;
      const exports = yield* Exports;
      const settings = yield* Settings;
      const chat = yield* Chat;
      const claude = yield* Claude;
      const services = yield* Effect.context<never>();
      const run: RunItem = Effect.runPromiseWith(services);
      const running = yield* FiberMap.make<string>();
      const waiting = new Map<string, ReadonlyArray<Message>>();
      const requests = new Map<string, PendingRequest>();

      const setWorking = (projectId: string, kind: WorkKind, startedAt: number) =>
        projects.setWork(projectId, "agent", { kind, startedAt });

      const ask = Effect.fn("Sessions.ask")(function* (
        projectId: string,
        content: ChatContent,
        startedAt: number,
        signal: AbortSignal
      ) {
        yield* projects.setWork(projectId, "agent", null);
        yield* projects.setNotice(projectId, "input");
        const item = yield* chat.add(projectId, content);
        const answer = yield* Effect.promise(
          () =>
            new Promise<Answer | null>((settle) => {
              requests.set(item.id, { item, projectId, settle });
              signal.addEventListener("abort", () => settle(null), { once: true });
            })
        );
        requests.delete(item.id);
        if (answer) {
          yield* projects.setNotice(projectId, null);
          yield* setWorking(projectId, "editing", startedAt);
        }
        return { item, answer };
      });

      const stopped: PermissionResult = { behavior: "deny", message: "The person stopped you" };

      const askQuestions = async (
        project: Project,
        input: Record<string, unknown>,
        startedAt: number,
        signal: AbortSignal
      ): Promise<PermissionResult> => {
        const decoded = Option.getOrNull(decodeQuestions(input));
        if (!decoded) {
          return { behavior: "deny", message: "That question could not be shown" };
        }
        const content: ChatContent = {
          _tag: "Questions",
          questions: decoded.questions.map((question) => ({
            ...question,
            multiSelect: question.multiSelect ?? false,
          })),
          answers: null,
        };
        const { item, answer } = await run(ask(project.id, content, startedAt, signal));
        if (answer?._tag !== "Answers") {
          return stopped;
        }
        const { answers } = answer;
        await run(chat.update(project.id, { ...item, content: { ...content, answers } }));
        return { behavior: "allow", updatedInput: { ...input, answers } };
      };

      const permissionAsker =
        (project: Project, startedAt: number): CanUseTool =>
        async (name, input, { signal, suggestions }) => {
          if (name === "AskUserQuestion") {
            return askQuestions(project, input, startedAt, signal);
          }
          const { request, detail } = describeTool(name, input, project.path);
          const content: ChatContent = {
            _tag: "Approval",
            title: request,
            detail,
            decision: null,
          };
          const { item, answer } = await run(ask(project.id, content, startedAt, signal));
          if (answer?._tag !== "Decision") {
            return stopped;
          }
          const { decision } = answer;
          await run(chat.update(project.id, { ...item, content: { ...content, decision } }));
          if (decision === "denied") {
            return { behavior: "deny", message: "The person said no to this" };
          }
          return {
            behavior: "allow",
            updatedInput: input,
            ...(decision === "always" && suggestions ? { updatedPermissions: suggestions } : {}),
          };
        };

      const converse = async (
        project: Project,
        prompt: string,
        path: string,
        startedAt: number,
        signal: AbortSignal
      ): Promise<void> => {
        const abortController = new AbortController();
        signal.addEventListener("abort", () => abortController.abort(), { once: true });
        const transcript = makeTranscript(project, chat, run);
        const isSupervised = project.permission === "supervised";
        const { model, sessionId } = project;
        const conversation = query({
          prompt,
          options: {
            abortController,
            cwd: project.path,
            pathToClaudeCodeExecutable: path,
            includePartialMessages: true,
            settingSources: ["user", "project", "local"],
            systemPrompt: { type: "preset", preset: "claude_code", append: agentInstructions },
            mcpServers: {
              bower: makeTools(project.id, { projects, media, editor, exports, settings }),
            },
            allowedTools: isSupervised ? readingTools : [...readingTools, ...changingTools],
            permissionMode: permissionModes[project.permission],
            allowDangerouslySkipPermissions: project.permission === "full",
            canUseTool: permissionAsker(project, startedAt),
            model: modelIdFor(model, claude.agent().models),
            ...(sessionId ? { resume: sessionId } : {}),
          },
        });
        try {
          for await (const message of conversation) {
            if (message.type === "system" && message.subtype === "init") {
              await run(projects.setSession(project.id, message.session_id));
            }
            if (message.type === "system" && message.subtype === "compact_boundary") {
              await run(chat.add(project.id, { _tag: "Marker", marker: "compacted" }));
            }
            if (message.type === "result" && (message.is_error || message.subtype !== "success")) {
              throw new BowerError({
                message:
                  message.subtype === "success"
                    ? message.result
                    : message.errors.join("\n") || "Claude stopped with an error",
              });
            }
            await writeMessage(message, transcript);
          }
        } finally {
          await transcript.stopSpeaking();
        }
      };

      const promptOf = (projectId: string, { text, mediaIds }: Message): string => {
        const links = media.linksOf(projectId);
        const files = mediaIds.flatMap((id) => {
          const file = media.find(id);
          return file ? [`- ${links.get(id) ?? file.path} (${file.name}, media id ${id})`] : [];
        });
        return files.length === 0 ? text : `${text}\n\nAttached files:\n${files.join("\n")}`;
      };

      const takeTurn = Effect.fn("Sessions.takeTurn")(function* (
        projectId: string,
        prompt: string,
        kind: WorkKind
      ) {
        const project = yield* projects.get(projectId);
        const path = yield* claude.requirePath;
        const startedAt = Date.now();
        const turn = yield* chat.add(projectId, {
          _tag: "Turn",
          endedAt: null,
          stopped: false,
          error: null,
        });
        yield* projects.setNotice(projectId, null);
        yield* setWorking(projectId, kind, startedAt);
        yield* editor.use(projectId);
        const failureOf = (cause: unknown) =>
          new BowerError({ message: cause instanceof Error ? cause.message : String(cause) });
        const exit = yield* Effect.tryPromise({
          try: (signal) => converse(project, prompt, path, startedAt, signal),
          catch: failureOf,
        }).pipe(
          Effect.onExit((ended) => endTurn(projectId, turn, ended)),
          Effect.exit
        );
        return Exit.isSuccess(exit);
      }, Effect.scoped);

      const endTurn = Effect.fn("Sessions.endTurn")(function* (
        projectId: string,
        turn: ChatItem,
        exit: Exit.Exit<void, BowerError>
      ) {
        const wasStopped = Exit.isFailure(exit) && Exit.hasInterrupts(exit);
        const error = Option.getOrNull(Exit.findErrorOption(exit))?.message ?? null;
        const endedAt = Date.now();
        yield* chat.update(projectId, {
          ...turn,
          content: { _tag: "Turn", endedAt, stopped: wasStopped, error },
        });
        yield* chat.settle(projectId);
        yield* projects.setWork(projectId, "agent", null);
        const { finished } = yield* Effect.orDie(projects.get(projectId));
        const notice = error ? "failed" : "ready";
        yield* projects.setNotice(projectId, wasStopped || finished ? null : notice);
      });

      const takeTurns = (
        projectId: string,
        message: Message,
        kind: WorkKind
      ): Effect.Effect<void, BowerError> =>
        Effect.gen(function* () {
          const succeeded = yield* takeTurn(projectId, promptOf(projectId, message), kind);
          const queued = waiting.get(projectId) ?? [];
          waiting.delete(projectId);
          if (succeeded && queued.length > 0) {
            yield* takeTurns(
              projectId,
              {
                text: queued.map(({ text }) => text).join("\n\n"),
                mediaIds: queued.flatMap(({ mediaIds }) => mediaIds),
              },
              "editing"
            );
          }
        });

      const start = Effect.fn("Sessions.start")(function* (
        projectId: string,
        message: Message,
        kind: WorkKind
      ) {
        yield* FiberMap.run(running, projectId, takeTurns(projectId, message, kind));
      });

      const requireIdle = Effect.fn("Sessions.requireIdle")(function* (projectId: string) {
        if (yield* FiberMap.has(running, projectId)) {
          return yield* new BowerError({ message: "Wait for the agent to stop first" });
        }
      });

      return Sessions.of({
        send: Effect.fn("Sessions.send")(function* (projectId, message) {
          yield* claude.requirePath;
          const project = yield* projects.get(projectId);
          yield* media.link(project, message.mediaIds);
          yield* chat.add(projectId, { _tag: "User", ...message });
          if (yield* FiberMap.has(running, projectId)) {
            waiting.set(projectId, [...(waiting.get(projectId) ?? []), message]);
            return;
          }
          yield* start(projectId, message, "editing");
        }),
        stop: Effect.fn("Sessions.stop")(function* (projectId) {
          waiting.delete(projectId);
          yield* FiberMap.remove(running, projectId);
        }),
        clear: Effect.fn("Sessions.clear")(function* (projectId) {
          yield* requireIdle(projectId);
          yield* projects.setSession(projectId, null);
          yield* chat.add(projectId, { _tag: "Marker", marker: "newSession" });
        }),
        compact: Effect.fn("Sessions.compact")(function* (projectId) {
          yield* requireIdle(projectId);
          const { sessionId } = yield* projects.get(projectId);
          if (!sessionId) {
            return yield* new BowerError({ message: "There is nothing to compact yet" });
          }
          yield* start(projectId, { text: "/compact", mediaIds: [] }, "compacting");
        }),
        answer: Effect.fn("Sessions.answer")(function* (itemId, answer) {
          const request = requests.get(itemId);
          if (!request) {
            return yield* new BowerError({ message: "The agent is no longer waiting for this" });
          }
          request.settle(answer);
        }),
      });
    })
  );
}
