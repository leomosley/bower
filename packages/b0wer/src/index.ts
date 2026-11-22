#!/usr/bin/env bun

import { BunRuntime } from "@effect/platform-bun";
import { Console, Effect } from "effect";
import { RuntimeError } from "~/lib/errors";
import { getApplicationStatus, startApplication, stopApplication } from "~/lib/lifecycle";
import { logPath } from "~/lib/runtime";
import { runServer } from "~/lib/server";

const [command, ...flags] = process.argv.slice(2);

const program = Effect.gen(function* () {
  switch (command) {
    case "start": {
      if (flags.some((flag) => flag !== "--headless")) {
        return yield* new RuntimeError({ message: "Usage: b0wer start [--headless]" });
      }
      const result = yield* startApplication({ headless: flags.includes("--headless") });
      yield* Console.log(
        `b0wer is ${result.alreadyRunning ? "already running" : "running"} at ${result.url}`
      );
      yield* Console.log(`Logs: ${logPath}`);
      break;
    }
    case "stop":
    case "status": {
      if (flags.length > 0) {
        return yield* new RuntimeError({ message: `Usage: b0wer ${command}` });
      }
      if (command === "stop") {
        yield* stopApplication();
        yield* Console.log("b0wer is stopped. Database files have been preserved.");
      } else {
        const status = yield* getApplicationStatus();
        yield* Console.log(`Server: ${status.server}`);
        yield* Console.log(`Postgres: ${status.database}`);
        if (status.server === "running") {
          yield* Console.log(status.url);
        }
      }
      break;
    }
    case "__serve": {
      yield* runServer();
      break;
    }
    case undefined:
    case "--help":
    case "-h": {
      yield* Console.log("Usage: b0wer <start [--headless] | stop | status>");
      break;
    }
    default: {
      return yield* new RuntimeError({ message: `Unknown command: ${command}` });
    }
  }
});

BunRuntime.runMain(program.pipe(Effect.tapError((error) => Console.error(error.message))), {
  disableErrorReporting: true,
});
