#!/usr/bin/env bun
import { BowerError } from "@b0wer/contracts";
import { BunRuntime } from "@effect/platform-bun";
import { Cause, Console, Effect } from "effect";
import { readFileSync } from "node:fs";
import { BowerConfig } from "../config.ts";
import { openInBrowser } from "../dialogs.ts";
import { isOperation } from "../operations/definitions.ts";
import { installSkills } from "../skills.ts";
import { parseRequest } from "./arguments.ts";
import { helpFor, overview } from "./help.ts";
import { initBower, initHelp } from "./init/init.ts";
import { operationName } from "./names.ts";
import { ensureServer, findServer, sendRequest, stopServer, waitForServer } from "./server.ts";

const openApp = Effect.fn("openApp")(function* () {
  const { port } = yield* BowerConfig;
  const url = `http://localhost:${port}`;
  if (yield* findServer()) {
    yield* Console.log(`bower is running at ${url}`);
  } else {
    yield* Effect.promise(() => import("../main.ts"));
    yield* waitForServer();
  }
  if (process.stdout.isTTY) {
    yield* openInBrowser(url);
  }
});

const requireOperation = Effect.fn("requireOperation")(function* (command: string) {
  const name = operationName(command);
  return isOperation(name)
    ? name
    : yield* new BowerError({ message: `There is no command called ${command}. Try bower help` });
});

const showHelp = Effect.fn("showHelp")(function* (command: string | undefined) {
  if (command === undefined) {
    return yield* Console.log(overview);
  }
  yield* Console.log(command === "init" ? initHelp : helpFor(yield* requireOperation(command)));
});

const stopApp = Effect.fn("stopApp")(function* () {
  yield* Console.log(JSON.stringify({ stopped: yield* stopServer() }));
});

const showSkills = Effect.fn("showSkills")(function* () {
  yield* Console.log(JSON.stringify(yield* installSkills(), null, 2));
});

const runCommand = Effect.fn("runCommand")(function* (
  command: string,
  given: ReadonlyArray<string>
) {
  const name = yield* requireOperation(command);
  if (given.includes("--help")) {
    return yield* showHelp(command);
  }
  const request = yield* parseRequest(name, given, {
    folder: process.cwd(),
    readInput: () => readFileSync(0, "utf8"),
  });
  yield* ensureServer();
  const result = yield* sendRequest(name, request);
  yield* Console.log(JSON.stringify(result, null, 2));
});

const program = (given: ReadonlyArray<string>) => {
  const [command, ...rest] = given;
  switch (command) {
    case undefined:
      return openApp();
    case "help":
    case "--help":
      return showHelp(rest[0]);
    case "stop":
      return stopApp();
    case "init":
      return rest.includes("--help") ? showHelp("init") : initBower(rest);
    case "skills":
      return showSkills();
    default:
      return runCommand(command, rest);
  }
};

const messageOf = (cause: Cause.Cause<unknown>): string => {
  const error = Cause.squash(cause);
  return error instanceof BowerError ? error.message : `bower stopped responding: ${String(error)}`;
};

program(process.argv.slice(2)).pipe(
  Effect.provide(BowerConfig.layer),
  Effect.catchCause((cause) =>
    Effect.sync(() => {
      console.error(JSON.stringify({ error: messageOf(cause) }));
      process.exitCode = 1;
    })
  ),
  BunRuntime.runMain
);
