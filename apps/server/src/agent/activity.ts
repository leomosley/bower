import { relative } from "node:path";

interface ToolCall {
  readonly title: string;
  readonly request: string;
  readonly detail: string;
}

type Names = Pick<ToolCall, "title" | "request">;

type Input = Readonly<Record<string, unknown>>;

const bowerNames: Readonly<Record<string, Names>> = {
  read_edit: { title: "Read the edit", request: "Read the edit" },
  change_edit: { title: "Changed the edit", request: "Change the edit" },
  undo: { title: "Undid a change", request: "Undo a change" },
  list_media: { title: "Looked through the media", request: "Look through the media" },
  add_media: { title: "Added media", request: "Add media" },
  remove_media: { title: "Removed media", request: "Remove media" },
  look: { title: "Looked at the video", request: "Look at the video" },
  song_beats: { title: "Listened for the beats", request: "Listen for the beats" },
  transcribe: { title: "Turned speech into text", request: "Turn speech into text" },
  rename_project: { title: "Renamed the project", request: "Rename the project" },
  export_video: { title: "Exported the video", request: "Export the video" },
  list_presets: { title: "Looked through the presets", request: "Look through the presets" },
  save_preset: { title: "Saved a preset", request: "Save a preset" },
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

const bowerDetails: Readonly<Record<string, (input: Input) => string>> = {
  change_edit: describeEdits,
  look: describeLook,
};

const listValues = (input: Input): string => Object.values(input).flat().join(", ");

export const describeTool = (name: string, input: Input, folder: string): ToolCall => {
  const bowerTool = /^mcp__bower__(.+)$/.exec(name)?.[1];
  if (bowerTool) {
    return {
      ...(bowerNames[bowerTool] ?? { title: bowerTool, request: bowerTool }),
      detail: (bowerDetails[bowerTool] ?? listValues)(input),
    };
  }
  const file = inProject(folder, string(input, "file_path"));
  const calls: Readonly<Record<string, ToolCall>> = {
    Bash: { title: "Ran a command", request: "Run a command", detail: string(input, "command") },
    Read: { title: "Read a file", request: "Read a file", detail: file },
    Edit: { title: "Edited a file", request: "Edit a file", detail: file },
    Write: { title: "Wrote a file", request: "Write a file", detail: file },
    Glob: {
      title: "Searched for files",
      request: "Search for files",
      detail: string(input, "pattern"),
    },
    Grep: {
      title: "Searched in files",
      request: "Search in files",
      detail: string(input, "pattern"),
    },
    WebSearch: {
      title: "Searched the web",
      request: "Search the web",
      detail: string(input, "query"),
    },
    WebFetch: {
      title: "Read a web page",
      request: "Read a web page",
      detail: string(input, "url"),
    },
    Agent: {
      title: "Asked a helper",
      request: "Ask a helper",
      detail: string(input, "description"),
    },
    Task: {
      title: "Asked a helper",
      request: "Ask a helper",
      detail: string(input, "description"),
    },
    Skill: { title: "Used a skill", request: "Use a skill", detail: string(input, "skill") },
  };
  return calls[name] ?? { title: name, request: `Use ${name}`, detail: "" };
};

export const hiddenTools = new Set(["AskUserQuestion", "TodoWrite", "ToolSearch"]);
