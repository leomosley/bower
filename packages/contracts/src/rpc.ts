import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Answer } from "./chat.ts";
import { Edit } from "./composition.ts";
import { ProjectEvent } from "./project.ts";
import { Layout, NewProject, PresetContent, Shell, SignInMethod, Theme } from "./shell.ts";
import { ExportSettings } from "./video-export.ts";

export class BowerError extends Schema.TaggedError<BowerError>()("BowerError", {
  message: Schema.String,
}) {}

const projectId = Schema.String;
const exportId = Schema.String;
const error = BowerError;

export const DroppedFile = Schema.Struct({
  name: Schema.String,
  size: Schema.Finite,
  lastModified: Schema.Finite,
});
export type DroppedFile = typeof DroppedFile.Type;

export const BowerRpc = RpcGroup.make(
  Rpc.make("WatchShell", { success: Shell, error, stream: true }),
  Rpc.make("FinishOnboarding", { error }),
  Rpc.make("SetTheme", { payload: { theme: Theme }, error }),

  Rpc.make("SetUpAgent", { error }),
  Rpc.make("SignInAgent", { payload: { method: SignInMethod }, error }),
  Rpc.make("CancelAgentSetup", { error }),
  Rpc.make("SetAgentEnabled", { payload: { enabled: Schema.Boolean }, error }),

  Rpc.make("CreateProject", {
    payload: NewProject,
    success: Schema.Struct({ id: projectId }),
    error,
  }),
  Rpc.make("RenameProject", { payload: { projectId, name: Schema.String }, error }),
  Rpc.make("MoveProject", {
    payload: { projectId, group: Schema.NullOr(Schema.String) },
    error,
  }),
  Rpc.make("SetFinished", { payload: { projectId, finished: Schema.Boolean }, error }),
  Rpc.make("SetLayout", { payload: { projectId, layout: Layout }, error }),
  Rpc.make("MarkSeen", { payload: { projectId }, error }),
  Rpc.make("LocateProject", { payload: { projectId }, error }),
  Rpc.make("WatchProject", {
    payload: { projectId },
    success: ProjectEvent,
    error,
    stream: true,
  }),

  Rpc.make("EditProject", { payload: { projectId, edits: Schema.Array(Edit) }, error }),
  Rpc.make("Undo", { payload: { projectId }, error }),
  Rpc.make("Redo", { payload: { projectId }, error }),

  Rpc.make("StartExport", { payload: { projectId, settings: ExportSettings }, error }),
  Rpc.make("CancelExport", { payload: { projectId }, error }),
  Rpc.make("RevealExport", { payload: { exportId }, error }),
  Rpc.make("RenameExport", { payload: { exportId, name: Schema.String }, error }),
  Rpc.make("RemoveExport", { payload: { exportId }, error }),

  Rpc.make("PickMedia", {
    payload: { projectId: Schema.NullOr(projectId) },
    success: Schema.Struct({ mediaIds: Schema.Array(Schema.String) }),
    error,
  }),
  Rpc.make("LinkDroppedFiles", {
    payload: { projectId: Schema.NullOr(projectId), files: Schema.Array(DroppedFile) },
    success: Schema.Struct({
      mediaIds: Schema.Array(Schema.String),
      notFound: Schema.Array(DroppedFile),
    }),
    error,
  }),
  Rpc.make("AddMediaToProject", {
    payload: { projectId, mediaIds: Schema.Array(Schema.String) },
    error,
  }),
  Rpc.make("RemoveMediaFromProject", {
    payload: { projectId, mediaId: Schema.String },
    error,
  }),
  Rpc.make("LocateMedia", { payload: { mediaId: Schema.String }, error }),
  Rpc.make("ForgetMedia", { payload: { mediaId: Schema.String }, error }),

  Rpc.make("SendMessage", {
    payload: { projectId, text: Schema.String, mediaIds: Schema.Array(Schema.String) },
    error,
  }),
  Rpc.make("StopAgent", { payload: { projectId }, error }),
  Rpc.make("ClearContext", { payload: { projectId }, error }),
  Rpc.make("CompactContext", { payload: { projectId }, error }),
  Rpc.make("AnswerRequest", {
    payload: { projectId, itemId: Schema.String, answer: Answer },
    error,
  }),
  Rpc.make("SetModel", { payload: { projectId, model: Schema.String }, error }),

  Rpc.make("SavePreset", {
    payload: { name: Schema.String, content: PresetContent },
    error,
  }),
  Rpc.make("RemovePreset", { payload: { presetId: Schema.String }, error }),

  Rpc.make("RunOperation", {
    payload: { name: Schema.String, project: Schema.String, input: Schema.Unknown },
    success: Schema.Unknown,
    error,
  })
);
