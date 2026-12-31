import { BowerError } from "@b0wer/contracts";
import { Console, Effect, Option, Schema } from "effect";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { requireProgram, runCommand } from "../../process.ts";
import { type Answers, runVisibly } from "./ask.ts";

const isWindows = process.platform === "win32";
const packageName = "b0wer";

const PublishedPackage = Schema.fromJsonString(
  Schema.Struct({ name: Schema.Literal(packageName), version: Schema.NonEmptyString })
);

const readPublishedPackage = () => {
  const file = resolve(import.meta.dir, "../../../../../package.json");
  return existsSync(file)
    ? Schema.decodeUnknownOption(PublishedPackage)(readFileSync(file, "utf8"))
    : Option.none();
};

const fileNamesOf = (name: string): ReadonlyArray<string> =>
  isWindows ? [`${name}.cmd`, `${name}.exe`, `${name}.bat`] : [name];

const opensBower = (file: string): boolean =>
  isWindows
    ? readFileSync(file, "utf8").includes(`${packageName}.cmd`)
    : realpathSync(file).includes(`/node_modules/${packageName}/`);

const isTemporary = (folder: string): boolean => /[\\/]node_modules[\\/]\.bin[\\/]?$/.test(folder);

export const otherProgram = (name: string, folders: ReadonlyArray<string>): string | null =>
  folders
    .filter((folder) => folder !== "" && !isTemporary(folder))
    .flatMap((folder) => fileNamesOf(name).map((file) => join(folder, file)))
    .find((file) => existsSync(file) && !opensBower(file)) ?? null;

const isCommandName = (name: string): boolean => /^[a-z0-9][a-z0-9._-]*$/i.test(name);

const chooseName = (answers: Answers, folders: ReadonlyArray<string>, wanted: string): string => {
  if (wanted === packageName) {
    return wanted;
  }
  if (!isCommandName(wanted)) {
    const question = "Use letters, numbers and dashes. What should the command be called?";
    return chooseName(answers, folders, answers.choose(question, packageName).trim());
  }
  const taken = otherProgram(wanted, folders);
  if (!taken) {
    return wanted;
  }
  const question = `${wanted} is already another program, at ${taken}. What should this command be called?`;
  return chooseName(answers, folders, answers.choose(question, packageName).trim());
};

const canWrite = (folder: string): boolean => {
  try {
    accessSync(folder, constants.W_OK);
    return true;
  } catch {
    return false;
  }
};

export const choosePrefix = (
  globalPrefix: string,
  isWritable: (folder: string) => boolean
): string => {
  const needed = isWindows
    ? [globalPrefix]
    : [join(globalPrefix, "bin"), join(globalPrefix, "lib", "node_modules")];
  return needed.every(isWritable) ? globalPrefix : join(homedir(), ".local");
};

const writeCommand = (binFolder: string, name: string): void => {
  if (name === packageName) {
    return;
  }
  if (isWindows) {
    writeFileSync(join(binFolder, `${name}.cmd`), `@"%~dp0${packageName}.cmd" %*\r\n`);
    return;
  }
  const file = join(binFolder, name);
  rmSync(file, { force: true });
  symlinkSync(packageName, file);
};

export const installCommand = Effect.fn("installCommand")(function* (
  answers: Answers,
  wantedName: string
) {
  const published = Option.getOrNull(readPublishedPackage());
  if (!published) {
    yield* Console.log("bower is running from its source code, so no command was installed");
    return null;
  }
  const npm = yield* requireProgram("npm", "Installing the bower command");
  const { exitCode, output } = yield* runCommand([npm, "prefix", "--global"]);
  if (exitCode !== 0) {
    return yield* new BowerError({ message: `npm could not say where it installs: ${output}` });
  }
  const prefix = choosePrefix(output.trim(), canWrite);
  const binFolder = isWindows ? prefix : join(prefix, "bin");
  const folders = (process.env["PATH"] ?? "").split(delimiter);
  const name = chooseName(answers, [...folders, binFolder], wantedName);
  mkdirSync(binFolder, { recursive: true });
  yield* Console.log(`Installing the command in ${binFolder}`);
  yield* runVisibly([
    npm,
    "install",
    "--global",
    "--prefix",
    prefix,
    "--no-audit",
    "--no-fund",
    `${packageName}@${published.version}`,
  ]);
  yield* Effect.try({
    try: () => writeCommand(binFolder, name),
    catch: () => new BowerError({ message: `${join(binFolder, name)} could not be written` }),
  });
  return { name, binFolder, isOnPath: folders.includes(binFolder) };
});
