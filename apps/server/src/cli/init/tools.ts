import { BowerError } from "@b0wer/contracts";
import { Console, Effect } from "effect";
import { hyperframes } from "../../hyperframes.ts";
import { lastLines } from "../../process.ts";
import { type Answers, type Command, runVisibly } from "./ask.ts";

interface PackageManager {
  readonly program: string;
  readonly install: Command;
}

const packageManagers: Readonly<Record<string, ReadonlyArray<PackageManager>>> = {
  linux: [
    { program: "apt-get", install: ["sudo", "apt-get", "install", "-y", "ffmpeg"] },
    { program: "dnf", install: ["sudo", "dnf", "install", "-y", "ffmpeg-free"] },
    { program: "pacman", install: ["sudo", "pacman", "-S", "--noconfirm", "ffmpeg"] },
    { program: "zypper", install: ["sudo", "zypper", "install", "-y", "ffmpeg"] },
    { program: "apk", install: ["sudo", "apk", "add", "ffmpeg"] },
  ],
  darwin: [{ program: "brew", install: ["brew", "install", "ffmpeg"] }],
  win32: [
    {
      program: "winget",
      install: ["winget", "install", "--exact", "--id", "Gyan.FFmpeg"],
    },
  ],
};

export const ffmpegInstall = (
  platform: string,
  isInstalled: (program: string) => boolean
): Command | null =>
  packageManagers[platform]?.find(({ program }) => isInstalled(program))?.install ?? null;

const isInstalled = (program: string): boolean => Bun.which(program) !== null;

const hasFfmpeg = (): boolean => ["ffmpeg", "ffprobe"].every(isInstalled);

export const setUpFfmpeg = Effect.fn("setUpFfmpeg")(function* ({ confirm }: Answers) {
  if (hasFfmpeg()) {
    return yield* Console.log("FFmpeg is installed");
  }
  const install = ffmpegInstall(process.platform, isInstalled);
  if (!install) {
    return yield* new BowerError({
      message: "bower needs FFmpeg. Install it from https://ffmpeg.org/download.html",
    });
  }
  const command = install.join(" ");
  if (!confirm(`bower needs FFmpeg. Run "${command}"?`)) {
    return yield* new BowerError({ message: `bower needs FFmpeg. Install it with: ${command}` });
  }
  yield* runVisibly(install);
  yield* Console.log(
    hasFfmpeg() ? "FFmpeg is installed" : "FFmpeg is installed. Open a new terminal to use it"
  );
});

const reasonIn = (output: string): string =>
  /^■\s*(.+)$/m.exec(output)?.[1] ?? lastLines(output, 1);

export const setUpBrowser = Effect.fn("setUpBrowser")(function* () {
  yield* Console.log("Checking the browser that draws videos. The first time downloads it");
  const { exitCode, output } = yield* hyperframes(["browser", "ensure"], {
    reason: "Drawing videos",
  });
  if (exitCode !== 0) {
    return yield* new BowerError({
      message: `The browser could not be downloaded: ${reasonIn(output)}`,
    });
  }
  yield* Console.log("The browser is ready");
});
