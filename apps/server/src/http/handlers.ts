import { BowerRpc } from "@b0wer/contracts";
import { Effect, Stream } from "effect";
import { Chat } from "../agent/chat.ts";
import { Claude } from "../agent/claude.ts";
import { Sessions } from "../agent/sessions.ts";
import { Changes } from "../changes.ts";
import { Media } from "../media/media.ts";
import { Operations } from "../operations/operations.ts";
import { Editor } from "../projects/editor.ts";
import { Exports } from "../projects/exports.ts";
import { Projects } from "../projects/projects.ts";
import { Versions } from "../projects/versions.ts";
import { Settings } from "../settings.ts";
import { ShellState } from "../shell.ts";

export const Handlers = BowerRpc.toLayer(
  Effect.gen(function* () {
    const shell = yield* ShellState;
    const settings = yield* Settings;
    const claude = yield* Claude;
    const projects = yield* Projects;
    const changes = yield* Changes;
    const editor = yield* Editor;
    const exports = yield* Exports;
    const versions = yield* Versions;
    const media = yield* Media;
    const chat = yield* Chat;
    const sessions = yield* Sessions;
    const operations = yield* Operations;

    const linkTo = Effect.fn("linkTo")(function* (
      projectId: string | null,
      mediaIds: ReadonlyArray<string>
    ) {
      if (projectId) {
        yield* media.link(yield* projects.get(projectId), mediaIds);
      }
    });

    const watchProject = Effect.fn("watchProject")(function* (projectId: string) {
      const events = yield* changes.project(projectId);
      yield* editor.use(projectId);
      const state = yield* editor.state(projectId);
      return Stream.concat(
        Stream.make(
          { _tag: "Chat" as const, items: chat.items(projectId) },
          { _tag: "Editor" as const, editor: state, reload: true },
          { _tag: "Export" as const, state: exports.state(projectId) }
        ),
        events
      );
    });

    return {
      WatchShell: () => Stream.unwrap(shell.watch),
      FinishOnboarding: () => settings.finishOnboarding,
      SetTheme: ({ theme }) => settings.setTheme(theme),

      SetUpAgent: () => claude.setUp,
      SignInAgent: ({ method }) => claude.signIn(method),
      CancelAgentSetup: () => claude.cancel,
      SetAgentEnabled: ({ enabled }) => settings.setAgentEnabled(enabled),

      CreateProject: (wanted) => projects.create(wanted).pipe(Effect.map((id) => ({ id }))),
      RenameProject: ({ projectId, name }) => projects.rename(projectId, name),
      MoveProject: ({ projectId, group }) => projects.move(projectId, group),
      SetFinished: ({ projectId, finished }) => projects.setFinished(projectId, finished),
      SetLayout: ({ projectId, layout }) => projects.setLayout(projectId, layout),
      MarkSeen: Effect.fn("MarkSeen")(function* ({ projectId }) {
        const { notice } = yield* projects.get(projectId);
        if (notice === "ready" || notice === "failed") {
          yield* projects.setNotice(projectId, null);
        }
      }),
      LocateProject: ({ projectId }) => projects.locate(projectId),
      WatchProject: ({ projectId }) => Stream.unwrap(watchProject(projectId)),

      EditProject: ({ projectId, edits }) => editor.edit(projectId, edits),
      Undo: ({ projectId }) => editor.undo(projectId),
      Redo: ({ projectId }) => editor.redo(projectId),

      StartExport: ({ projectId, settings: chosen }) => exports.start(projectId, chosen),
      CancelExport: ({ projectId }) => exports.cancel(projectId),
      RevealExport: ({ exportId }) => exports.reveal(exportId),
      RenameExport: ({ exportId, name }) => versions.rename(exportId, name),
      RemoveExport: ({ exportId }) => versions.remove(exportId),

      PickMedia: Effect.fn("PickMedia")(function* ({ projectId }) {
        const mediaIds = yield* media.pick;
        yield* linkTo(projectId, mediaIds);
        return { mediaIds };
      }),
      LinkDroppedFiles: Effect.fn("LinkDroppedFiles")(function* ({ projectId, files }) {
        const result = yield* media.addDropped(files);
        yield* linkTo(projectId, result.mediaIds);
        return result;
      }),
      AddMediaToProject: ({ projectId, mediaIds }) => linkTo(projectId, mediaIds),
      RemoveMediaFromProject: Effect.fn("RemoveMediaFromProject")(function* ({
        projectId,
        mediaId,
      }) {
        yield* media.unlink(yield* projects.get(projectId), mediaId);
      }),
      LocateMedia: ({ mediaId }) => media.locate(mediaId),
      ForgetMedia: ({ mediaId }) => media.forget(mediaId),

      SendMessage: ({ projectId, text, mediaIds }) => sessions.send(projectId, { text, mediaIds }),
      StopAgent: ({ projectId }) => sessions.stop(projectId),
      ClearContext: ({ projectId }) => sessions.clear(projectId),
      CompactContext: ({ projectId }) => sessions.compact(projectId),
      AnswerRequest: ({ itemId, answer }) => sessions.answer(itemId, answer),
      SetModel: ({ projectId, model }) => projects.setModel(projectId, model),

      SavePreset: ({ name, content }) => settings.savePreset(name, content),
      RemovePreset: ({ presetId }) => settings.removePreset(presetId),

      RunOperation: ({ name, project, input }) => operations.runFromOutside(name, project, input),
    };
  })
);
