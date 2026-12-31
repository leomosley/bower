import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";

interface CommandOptions {
  readonly cwd?: string;
  readonly env?: Readonly<Record<string, string>>;
  readonly onLine?: (line: string) => void;
}

export interface CommandResult {
  readonly exitCode: number;
  readonly output: string;
}

const outputLimit = 200_000;

const collect = async (
  stream: ReadableStream<Uint8Array>,
  onLine: (line: string) => void
): Promise<string> => {
  const decoder = new TextDecoder();
  const read = { all: "", unfinished: "" };
  for await (const chunk of stream) {
    const text = decoder.decode(chunk, { stream: true });
    const lines = `${read.unfinished}${text}`.split(/[\r\n]+/);
    read.all = `${read.all}${text}`.slice(-outputLimit);
    read.unfinished = lines.pop() ?? "";
    lines.filter((line) => line !== "").forEach(onLine);
  }
  if (read.unfinished !== "") {
    onLine(read.unfinished);
  }
  return read.all;
};

export const runCommand = (
  command: readonly [string, ...ReadonlyArray<string>],
  { cwd, env, onLine = () => undefined }: CommandOptions = {}
): Effect.Effect<CommandResult, BowerError> =>
  Effect.tryPromise({
    try: async (signal) => {
      const child = Bun.spawn([...command], {
        ...(cwd ? { cwd } : {}),
        env: { ...process.env, ...env },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      });
      const stop = () => child.kill("SIGTERM");
      signal.addEventListener("abort", stop, { once: true });
      const [output, errors, exitCode] = await Promise.all([
        collect(child.stdout, onLine),
        collect(child.stderr, onLine),
        child.exited,
      ]);
      return { exitCode, output: exitCode === 0 ? output : `${output}\n${errors}`.trim() };
    },
    catch: () => new BowerError({ message: `Could not run ${command[0]}` }),
  });

export const lastLines = (output: string, count = 3): string =>
  output
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .slice(-count)
    .join("\n");

export const requireProgram = (name: string, reason: string): Effect.Effect<string, BowerError> => {
  const path = Bun.which(name);
  return path
    ? Effect.succeed(path)
    : Effect.fail(new BowerError({ message: `${reason} needs ${name}, which is not installed` }));
};
