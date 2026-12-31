import { Edit, EffectUse, ExportQuality, FrameRate, TextStyle } from "@b0wer/contracts";
import { Schema } from "effect";

type Fields = Schema.Struct.Fields;
type FieldName<Input extends Fields> = Extract<keyof Input, string>;

export interface Definition<Input extends Fields = Fields> {
  readonly description: string;
  readonly input: Schema.Struct<Input>;
  readonly positional: ReadonlyArray<FieldName<Input>>;
  readonly files: ReadonlyArray<FieldName<Input>>;
}

export interface Operation {
  readonly input: Schema.Decoder<unknown>;
}

const define = <const Input extends Fields>(
  description: string,
  input: Input,
  { positional = [], files = [] }: Partial<Pick<Definition<Input>, "positional" | "files">> = {}
): Definition<Input> => ({ description, input: Schema.Struct(input), positional, files });

const described = (description: string) => Schema.NonEmptyString.annotate({ description });

const Seconds = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0));

export const projectOperations = {
  read_edit: define("Read the current edit: canvas, clips, settings, songs, problems.", {}),
  change_edit: define(
    "Make one or more edits as a single undo step. Times are seconds. UpdateClip changes only the fields given, but motion, effects, box and textStyle are replaced whole, so include the parts to keep. AddMedia and ReplaceMedia take a mediaId from list_media. ReplaceMedia swaps the file of a clip for one of the same kind and keeps its timing, effects and motion. Clips move to a free track if they would overlap.",
    { edits: Schema.Array(Edit) },
    { positional: ["edits"] }
  ),
  replace_media: define(
    "Swap the file of a clip for another of the same kind, by its path on this computer. The clip keeps its timing, effects and motion.",
    {
      clip: described("The id of the clip, such as audio-1"),
      file: described("The path of the new file"),
    },
    { positional: ["clip", "file"], files: ["file"] }
  ),
  undo: define("Undo the last change to the edit, whoever made it.", {}),
  list_media: define(
    "List every file in the media store. inProject has the path to use in index.html if the file is in this project.",
    {}
  ),
  add_media: define(
    "Link files on this computer into the media store and this project. Files are never copied. Use absolute paths.",
    { paths: Schema.Array(Schema.NonEmptyString).check(Schema.isMinLength(1)) },
    { positional: ["paths"], files: ["paths"] }
  ),
  remove_media: define(
    "Take a file out of this project. It stays in the media store. Clips that use it will show as missing.",
    { mediaId: Schema.NonEmptyString },
    { positional: ["mediaId"] }
  ),
  look: define(
    "See what the edit looks like at up to 8 moments, in seconds, as images. Use it to check visual work.",
    { times: Schema.Array(Seconds).check(Schema.isMinLength(1), Schema.isMaxLength(8)) },
    { positional: ["times"] }
  ),
  song_beats: define(
    "Get the tempo and the time of every beat of the sound in the edit. Times count from the start of the file, so take away the clip's mediaStart and add its start.",
    {}
  ),
  transcribe: define(
    "Turn the speech in a media file into words with times. The first use downloads a speech model.",
    { src: described("A path in the project, such as media/talk.mp4, or an absolute path") },
    { positional: ["src"] }
  ),
  rename_project: define(
    "Rename this project.",
    { name: Schema.NonEmptyString },
    { positional: ["name"] }
  ),
  export_video: define(
    "Export the edit to an MP4 as a new version and wait for it. Returns the file path. Leave the settings out for the highest quality.",
    { quality: Schema.optionalKey(ExportQuality), frameRate: Schema.optionalKey(FrameRate) }
  ),
};

export const outsideOperations = {
  start_work: define(
    "Show the project as Working in bower while you work on it. Working ends by itself after 30 minutes with no commands or changes.",
    {}
  ),
  end_work: define("Say you are done. The project shows as Ready in bower, or as Failed.", {
    failed: Schema.optionalKey(
      Schema.Boolean.annotate({ description: "The work did not succeed" })
    ),
  }),
  finish_project: define(
    "Move the project to Finished. Any later change to the edit brings it back out.",
    {}
  ),
};

export const bowerOperations = {
  list_projects: define("List every project with its id, name, group, folder and state.", {}),
  create_project: define(
    "Create a project. Name a group to put it in that group, which is made if it is new. Use from to start with a copy of the edit, effects, scenes and media of another project. Returns the new project's id and folder.",
    {
      name: Schema.NonEmptyString,
      group: Schema.optionalKey(Schema.NonEmptyString),
      from: Schema.optionalKey(
        described("The id or name of the project to copy. Names in the same group come first")
      ),
    },
    { positional: ["name"] }
  ),
  move_project: define(
    "Move a project and its folder to a group, or out of its group when no group is given.",
    {
      project: described("The id or name of the project"),
      group: Schema.optionalKey(Schema.NonEmptyString),
    },
    { positional: ["project"] }
  ),
  list_effects: define("List the built-in effects and their settings.", {}),
  list_presets: define("List the saved effect and text style presets.", {}),
  save_preset: define(
    "Save an effect with its settings, or a text style, so it can be reused in any project.",
    {
      name: Schema.NonEmptyString,
      effect: Schema.optionalKey(EffectUse),
      style: Schema.optionalKey(TextStyle),
    },
    { positional: ["name"] }
  ),
};

export const sharedOperations = { ...projectOperations, ...bowerOperations };
export const allOperations = { ...sharedOperations, ...outsideOperations };
export type OperationName = keyof typeof allOperations;

export const isOperation = (name: string): name is OperationName =>
  Object.hasOwn(allOperations, name);

export const needsProject = (name: OperationName): boolean => !Object.hasOwn(bowerOperations, name);
