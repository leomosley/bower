import { BowerError } from "@b0wer/contracts";
import { Console, Effect } from "effect";
import { parseArgs } from "node:util";
import { BowerConfig } from "../../config.ts";
import { installSkills } from "../../skills.ts";
import { findServer } from "../server.ts";
import { answersFrom } from "./ask.ts";
import { installCommand } from "./install-command.ts";
import { setUpBrowser, setUpFfmpeg } from "./tools.ts";

export const initHelp = `bower init

Set up bower: make its folder, check for FFmpeg and the browser that draws videos, and install the bower command. It is safe to run again, and running a newer version updates bower.

Options:
  --name  What to call the command. bower if left out
  --yes   Answer yes to every question`;

const pathAdvice = (binFolder: string): string =>
  process.platform === "win32"
    ? `Add ${binFolder} to your PATH, then open a new terminal`
    : `Your terminal does not look in ${binFolder} yet. Add this to your shell's settings, then open a new terminal:\n\n  export PATH="${binFolder}:$PATH"\n`;

const reportProblem = <Services>(step: Effect.Effect<void, BowerError, Services>) =>
  step.pipe(
    Effect.as(true),
    Effect.catch(({ message }) => Console.error(message).pipe(Effect.as(false)))
  );

export const initBower = Effect.fn("initBower")(function* (given: ReadonlyArray<string>) {
  const { values } = yield* Effect.try({
    try: () =>
      parseArgs({
        args: [...given],
        options: {
          name: { type: "string", default: "bower" },
          yes: { type: "boolean", default: false },
        },
      }),
    catch: () => new BowerError({ message: "Those options are not known. Try bower help init" }),
  });
  const answers = answersFrom(values.yes);
  const { home } = yield* BowerConfig;
  yield* installSkills();
  yield* Console.log(`Your projects and media are in ${home}`);
  const hasFfmpeg = yield* reportProblem(setUpFfmpeg(answers));
  const hasBrowser = yield* reportProblem(setUpBrowser());
  const installed = yield* installCommand(answers, values.name);
  if (installed && !installed.isOnPath) {
    yield* Console.log(pathAdvice(installed.binFolder));
  }
  if (yield* findServer()) {
    yield* Console.log("bower is running. To use this version, stop it and start it again");
  }
  if (!hasFfmpeg || !hasBrowser) {
    yield* Console.log("Fix the problems above before you make a video");
  }
  if (installed) {
    yield* Console.log(`Start bower with: ${installed.name}`);
  }
});
