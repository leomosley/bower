import { Schema } from "effect";
import { TextStyle } from "./composition.ts";
import { EffectUse } from "./param.ts";
import { VideoExport } from "./video-export.ts";

export const Theme = Schema.Literals(["system", "light", "dark"]);
export type Theme = typeof Theme.Type;

export const MediaKind = Schema.Literals(["video", "audio", "image"]);
export type MediaKind = typeof MediaKind.Type;

export const stripFrames = 40;

export const MediaItem = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  path: Schema.String,
  kind: MediaKind,
  duration: Schema.NullOr(Schema.Finite),
  width: Schema.NullOr(Schema.Finite),
  height: Schema.NullOr(Schema.Finite),
  hasAudio: Schema.Boolean,
  missing: Schema.Boolean,
});
export type MediaItem = typeof MediaItem.Type;

export const TabName = Schema.Literals(["agent", "editing", "export"]);
export type TabName = typeof TabName.Type;

export const Side = Schema.Literals(["left", "right"]);
export type Side = typeof Side.Type;

export const Layout = Schema.Struct({
  activeTab: TabName,
  split: Schema.NullOr(
    Schema.Struct({
      order: Schema.Tuple([TabName, TabName]),
      ratio: Schema.Finite,
      hiddenSide: Schema.optionalKey(Side),
    })
  ),
  mediaOpen: Schema.Boolean,
  timelineShare: Schema.optionalKey(Schema.Finite),
});
export type Layout = typeof Layout.Type;

export const defaultLayout: Layout = { activeTab: "agent", split: null, mediaOpen: false };

export const WorkKind = Schema.Literals(["editing", "compacting", "rendering"]);
export type WorkKind = typeof WorkKind.Type;

export const Work = Schema.Struct({
  kind: WorkKind,
  startedAt: Schema.Finite,
});
export type Work = typeof Work.Type;

export const Notice = Schema.Literals(["ready", "input", "failed"]);
export type Notice = typeof Notice.Type;

export const ProjectMedia = Schema.Struct({ id: Schema.String, src: Schema.String });
export type ProjectMedia = typeof ProjectMedia.Type;

export const ContentShape = Schema.Struct({
  width: Schema.Finite,
  height: Schema.Finite,
  duration: Schema.Finite,
});
export type ContentShape = typeof ContentShape.Type;

export const NewProject = Schema.Struct({
  name: Schema.optionalKey(Schema.String),
  group: Schema.optionalKey(Schema.String),
  copyOf: Schema.optionalKey(Schema.String),
});
export type NewProject = typeof NewProject.Type;

export const ProjectSummary = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  group: Schema.NullOr(Schema.String),
  path: Schema.String,
  missing: Schema.Boolean,
  finished: Schema.Boolean,
  changedAt: Schema.Finite,
  movedAt: Schema.Finite,
  work: Schema.NullOr(Work),
  notice: Schema.NullOr(Notice),
  layout: Layout,
  model: Schema.NullOr(Schema.String),
  media: Schema.Array(ProjectMedia),
  content: Schema.NullOr(ContentShape),
  exports: Schema.Array(VideoExport),
  isExported: Schema.Boolean,
});
export type ProjectSummary = typeof ProjectSummary.Type;

export const AgentModel = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  description: Schema.String,
});
export type AgentModel = typeof AgentModel.Type;

export const SignInMethod = Schema.Literals(["claude", "console"]);
export type SignInMethod = typeof SignInMethod.Type;

export const AgentPhase = Schema.Union([
  Schema.TaggedStruct("Checking", {}),
  Schema.TaggedStruct("NotSetUp", { installed: Schema.Boolean }),
  Schema.TaggedStruct("Installing", {}),
  Schema.TaggedStruct("InstallFailed", { message: Schema.String }),
  Schema.TaggedStruct("SigningIn", {
    url: Schema.NullOr(Schema.String),
    message: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct("Ready", {
    version: Schema.String,
    account: Schema.String,
  }),
]);
export type AgentPhase = typeof AgentPhase.Type;

export const Agent = Schema.Struct({
  id: Schema.Literal("claude"),
  name: Schema.String,
  enabled: Schema.Boolean,
  phase: AgentPhase,
  installCommand: Schema.String,
  signInCommand: Schema.String,
  models: Schema.Array(AgentModel),
});
export type Agent = typeof Agent.Type;

export const isConnected = ({ enabled, phase }: Agent): boolean =>
  enabled && phase._tag === "Ready";

export const PresetContent = Schema.Union([
  Schema.TaggedStruct("Effect", { effect: EffectUse }),
  Schema.TaggedStruct("Text", { style: TextStyle }),
]);
export type PresetContent = typeof PresetContent.Type;

export const Preset = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  content: PresetContent,
});
export type Preset = typeof Preset.Type;

export const Shell = Schema.Struct({
  onboarded: Schema.Boolean,
  theme: Theme,
  contentPort: Schema.Finite,
  projects: Schema.Array(ProjectSummary),
  media: Schema.Array(MediaItem),
  agents: Schema.Array(Agent),
  presets: Schema.Array(Preset),
});
export type Shell = typeof Shell.Type;
