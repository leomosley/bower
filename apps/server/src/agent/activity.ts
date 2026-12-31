import { relative } from "node:path";

interface ToolCall {
  readonly title: string;
  readonly detail: string;
}

type Input = Readonly<Record<string, unknown>>;

const bowerTitles: Readonly<Record<string, string>> = {
  read_edit: "Read the edit",
  change_edit: "Changed the edit",
  replace_media: "Replaced a file",
  undo: "Undid a change",
  list_media: "Looked through the media",
  add_media: "Added media",
  remove_media: "Removed media",
  look: "Looked at the video",
  song_beats: "Listened for the beats",
  transcribe: "Turned speech into text",
  list_projects: "Looked through the projects",
  create_project: "Created a project",
  move_project: "Moved a project",
  list_effects: "Looked through the effects",
  rename_project: "Renamed the project",
  export_video: "Exported the video",
  list_presets: "Looked through the presets",
  save_preset: "Saved a preset",
};

const string = (input: Input, key: string): string => {
  const value = input[key];
  return typeof value === "string" ? value : "";
};

const inProject = (folder: string, path: string): string => {
  const inside = relative(folder, path);
  return inside.startsWith("..") ? path : inside;
};

const editNames: Readonly<Record<string, string>> = {
  AddMedia: "add media",
  ReplaceMedia: "replace the file of",
  AddText: "add text",
  UpdateClip: "change",
  SplitClip: "split",
  TrimClip: "trim",
  RemoveClips: "remove",
  DuplicateClips: "duplicate",
  SetCanvas: "resize the picture",
};

const describeEdit = (edit: Input): string => {
  const tag = string(edit, "_tag");
  const { ids } = edit;
  const clips = Array.isArray(ids) ? ids.join(" and ") : string(edit, "id");
  return [editNames[tag] ?? tag, clips].join(" ").trim();
};

const describeEdits = ({ edits }: Input): string =>
  Array.isArray(edits) ? edits.map(describeEdit).join(", ") : "";

const describeLook = ({ times }: Input): string =>
  Array.isArray(times) ? `at ${times.map((time) => `${time}s`).join(", ")}` : "";

const describeNewProject = (input: Input): string =>
  [string(input, "group"), string(input, "name")].filter((part) => part !== "").join(" / ");

const bowerDetails: Readonly<Record<string, (input: Input) => string>> = {
  change_edit: describeEdits,
  look: describeLook,
  create_project: describeNewProject,
};

const listValues = (input: Input): string => Object.values(input).flat().join(", ");

export const describeTool = (name: string, input: Input, folder: string): ToolCall => {
  const bowerTool = /^mcp__bower__(.+)$/.exec(name)?.[1];
  if (bowerTool) {
    return {
      title: bowerTitles[bowerTool] ?? bowerTool,
      detail: (bowerDetails[bowerTool] ?? listValues)(input),
    };
  }
  const file = inProject(folder, string(input, "file_path"));
  const calls: Readonly<Record<string, ToolCall>> = {
    Bash: { title: "Ran a command", detail: string(input, "command") },
    Read: { title: "Read a file", detail: file },
    Edit: { title: "Edited a file", detail: file },
    Write: { title: "Wrote a file", detail: file },
    Glob: {
      title: "Searched for files",
      detail: string(input, "pattern"),
    },
    Grep: {
      title: "Searched in files",
      detail: string(input, "pattern"),
    },
    WebSearch: {
      title: "Searched the web",
      detail: string(input, "query"),
    },
    WebFetch: {
      title: "Read a web page",
      detail: string(input, "url"),
    },
    Agent: {
      title: "Asked a helper",
      detail: string(input, "description"),
    },
    Task: {
      title: "Asked a helper",
      detail: string(input, "description"),
    },
    Skill: { title: "Used a skill", detail: string(input, "skill") },
  };
  return calls[name] ?? { title: name, detail: "" };
};

export const hiddenTools = new Set(["AskUserQuestion", "TodoWrite", "ToolSearch"]);
