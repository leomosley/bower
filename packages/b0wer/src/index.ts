#!/usr/bin/env bun

import { showStatus, startApplication, stopApplication } from "~/lib/lifecycle";
import { runServer } from "~/lib/server";

const [command, ...flags] = process.argv.slice(2);

try {
  switch (command) {
    case "start": {
      if (flags.some((flag) => flag !== "--headless")) {
        throw new Error("Usage: b0wer start [--headless]");
      }
      await startApplication(flags.includes("--headless"));
      break;
    }
    case "stop":
    case "status": {
      if (flags.length > 0) {
        throw new Error(`Usage: b0wer ${command}`);
      }
      if (command === "stop") {
        await stopApplication();
      } else {
        await showStatus();
      }
      break;
    }
    case "__serve": {
      await runServer();
      break;
    }
    case undefined:
    case "--help":
    case "-h": {
      console.log("Usage: b0wer <start [--headless] | stop | status>");
      break;
    }
    default: {
      throw new Error(`Unknown command: ${command}`);
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
