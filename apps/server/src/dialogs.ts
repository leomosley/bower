import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";
import { dirname } from "node:path";
import { runCommand } from "./process.ts";

type Pick = "files" | "file" | "folder";
type Command = readonly [string, ...ReadonlyArray<string>];

interface Picker {
  readonly program: string;
  readonly command: Readonly<Record<Pick, (title: string) => Command>>;
}

const appleScript = (choose: string): Command => [
  "osascript",
  "-e",
  `set chosen to ${choose}`,
  "-e",
  "set paths to {}",
  "-e",
  "repeat with item_ in (chosen as list)",
  "-e",
  "set end of paths to POSIX path of item_",
  "-e",
  "end repeat",
  "-e",
  "set text item delimiters to linefeed",
  "-e",
  "paths as text",
];

const powershell = (script: string): Command => [
  "powershell",
  "-NoProfile",
  "-STA",
  "-Command",
  `Add-Type -AssemblyName System.Windows.Forms; ${script}`,
];

const windowsFiles = (many: boolean) => (title: string) =>
  powershell(
    `$d = New-Object System.Windows.Forms.OpenFileDialog; $d.Title = '${title}'; $d.Multiselect = $${many}; if ($d.ShowDialog() -eq 'OK') { $d.FileNames -join [char]10 }`
  );

const pickers: Readonly<Record<string, ReadonlyArray<Picker>>> = {
  linux: [
    {
      program: "zenity",
      command: {
        files: (title) => [
          "zenity",
          "--file-selection",
          "--multiple",
          "--separator=\n",
          `--title=${title}`,
        ],
        file: (title) => ["zenity", "--file-selection", `--title=${title}`],
        folder: (title) => ["zenity", "--file-selection", "--directory", `--title=${title}`],
      },
    },
    {
      program: "kdialog",
      command: {
        files: (title) => [
          "kdialog",
          "--title",
          title,
          "--getopenfilename",
          "--multiple",
          "--separate-output",
        ],
        file: (title) => ["kdialog", "--title", title, "--getopenfilename"],
        folder: (title) => ["kdialog", "--title", title, "--getexistingdirectory"],
      },
    },
  ],
  darwin: [
    {
      program: "osascript",
      command: {
        files: (title) =>
          appleScript(`choose file with prompt "${title}" with multiple selections allowed`),
        file: (title) => appleScript(`choose file with prompt "${title}"`),
        folder: (title) => appleScript(`choose folder with prompt "${title}"`),
      },
    },
  ],
  win32: [
    {
      program: "powershell",
      command: {
        files: windowsFiles(true),
        file: windowsFiles(false),
        folder: () =>
          powershell(
            "$d = New-Object System.Windows.Forms.FolderBrowserDialog; if ($d.ShowDialog() -eq 'OK') { $d.SelectedPath }"
          ),
      },
    },
  ],
};

export const pickPaths = Effect.fn("pickPaths")(function* (pick: Pick, title: string) {
  const picker = pickers[process.platform]?.find(({ program }) => Bun.which(program));
  if (!picker) {
    return yield* new BowerError({
      message: "bower could not open a file window. On Linux, install zenity or kdialog.",
    });
  }
  const { exitCode, output } = yield* runCommand(picker.command[pick](title));
  if (exitCode !== 0 && /display|cannot open/i.test(output)) {
    return yield* new BowerError({ message: "bower could not open a file window on this screen" });
  }
  return exitCode === 0
    ? output
        .split("\n")
        .map((path) => path.trim())
        .filter((path) => path !== "")
    : [];
});

const openCommands: Readonly<Record<string, (url: string) => Command>> = {
  linux: (url) => ["xdg-open", url],
  darwin: (url) => ["open", url],
  win32: (url) => ["explorer", url],
};

export const openInBrowser = Effect.fn("openInBrowser")(function* (url: string) {
  const command = openCommands[process.platform];
  if (command) {
    yield* runCommand(command(url)).pipe(Effect.ignore);
  }
});

const revealCommands: Readonly<Record<string, (path: string) => Command>> = {
  linux: (path) => ["xdg-open", dirname(path)],
  darwin: (path) => ["open", "-R", path],
  win32: (path) => ["explorer", `/select,${path}`],
};

export const revealFile = Effect.fn("revealFile")(function* (path: string) {
  const command = revealCommands[process.platform];
  if (!command) {
    return yield* new BowerError({ message: `The file is at ${path}` });
  }
  const { exitCode } = yield* runCommand(command(path));
  if (exitCode !== 0 && process.platform !== "win32") {
    return yield* new BowerError({ message: `The file is at ${path}` });
  }
});
