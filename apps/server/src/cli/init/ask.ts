import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";

export type Command = readonly [string, ...ReadonlyArray<string>];

export interface Answers {
  readonly confirm: (question: string) => boolean;
  readonly choose: (question: string, suggested: string) => string;
}

export const answersFrom = (acceptAll: boolean): Answers =>
  acceptAll
    ? { confirm: () => true, choose: (_question, suggested) => suggested }
    : {
        confirm: (question) => process.stdin.isTTY && confirm(question),
        choose: (question, suggested) =>
          process.stdin.isTTY ? (prompt(question, suggested) ?? suggested) : suggested,
      };

export const runVisibly = Effect.fn("runVisibly")(function* (command: Command) {
  const exitCode = yield* Effect.tryPromise({
    try: () => Bun.spawn([...command], { stdio: ["inherit", "inherit", "inherit"] }).exited,
    catch: () => new BowerError({ message: `Could not run ${command[0]}` }),
  });
  if (exitCode !== 0) {
    return yield* new BowerError({ message: `This did not work: ${command.join(" ")}` });
  }
});
