import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";
import { dirname, join } from "node:path";
import { requireProgram, runCommand } from "./process.ts";

const commandFile = join(
  dirname(Bun.resolveSync("hyperframes/package.json", import.meta.dir)),
  "dist/cli.js"
);

interface HyperframesOptions {
  readonly reason: string;
  readonly cwd?: string;
  readonly onLine?: (line: string) => void;
}

export const hyperframes = Effect.fn("hyperframes")(function* (
  commandArguments: ReadonlyArray<string>,
  { reason, cwd, onLine }: HyperframesOptions
) {
  const node = yield* requireProgram("node", reason);
  const result = yield* runCommand([node, commandFile, ...commandArguments], {
    env: { DO_NOT_TRACK: "1", CI: "1" },
    ...(cwd ? { cwd } : {}),
    ...(onLine ? { onLine } : {}),
  });
  return result;
});

export const failure = (message: string, output: string): BowerError => {
  const reason = output
    .split("\n")
    .map((line) => line.replaceAll(/\u001B\[[0-9;]*m/g, "").trim())
    .findLast((line) => /error|fail/i.test(line));
  return new BowerError({ message: reason ? `${message}: ${reason.slice(0, 300)}` : message });
};
