import { BunServices } from "@effect/platform-bun";
import { spawn, type ChildProcess as DetachedProcess } from "node:child_process";
import { open, unlink } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Effect, Exit, Schedule, Schema } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { PortInUseError, ReadinessError, RuntimeError, type StartupError } from "~/lib/errors";
import { databaseStatus, startDatabase, stopDatabase } from "~/lib/podman";
import {
  applicationUrl,
  dataDirectory,
  lifecycleLock,
  logPath,
  readJson,
  runtimeOperation,
  serverUrl,
  serverPort,
  writeJson,
} from "~/lib/runtime";

declare const B0WER_COMPILED: boolean;

export type StartOptions = { headless: boolean };
export type StartResult = { url: string; alreadyRunning: boolean };

const serverStateSchema = Schema.Struct({
  instanceId: Schema.NonEmptyString,
  token: Schema.NonEmptyString,
});
const healthSchema = Schema.Struct({
  application: Schema.Literal("b0wer"),
  instanceId: Schema.NonEmptyString,
  pid: Schema.Int,
  healthy: Schema.Boolean,
});
type ServerState = typeof serverStateSchema.Type;

const getHealth = Effect.fnUntraced(function* (state: ServerState | null) {
  if (!state) {
    return null;
  }
  return yield* Effect.tryPromise(async (signal) => {
    const response = await fetch(`${serverUrl}/api/health`, { signal });
    return (await response.json()) as unknown;
  }).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(healthSchema)),
    Effect.map((health) => (health.instanceId === state.instanceId ? health : null)),
    Effect.catch(() => Effect.succeed(null)),
    Effect.timeoutOrElse({ duration: "3 seconds", orElse: () => Effect.succeed(null) })
  );
});

const assertPortAvailable = Effect.acquireRelease(
  Effect.tryPromise({
    try: () =>
      new Promise<ReturnType<typeof createServer>>((resolve, reject) => {
        const socket = createServer();
        socket.once("error", reject);
        socket.listen(serverPort, "127.0.0.1", () => resolve(socket));
      }),
    catch: () =>
      new PortInUseError({ message: `Port ${serverPort} is already in use by another process.` }),
  }),
  (socket) =>
    Effect.promise(
      () =>
        new Promise<void>((resolve, reject) => {
          socket.close((error) => (error ? reject(error) : resolve()));
        })
    )
).pipe(Effect.scoped);

const awaitChildExit = (child: DetachedProcess) =>
  Effect.callback<void>((resume) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resume(Effect.void);
      return;
    }
    const onExit = () => resume(Effect.void);
    child.once("exit", onExit);
    return Effect.sync(() => {
      child.removeListener("exit", onExit);
    });
  });

const stopChild = Effect.fnUntraced(function* (child: DetachedProcess) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  child.kill("SIGTERM");
  yield* awaitChildExit(child).pipe(
    Effect.timeoutOrElse({
      duration: "5 seconds",
      orElse: () =>
        Effect.sync(() => child.kill("SIGKILL")).pipe(Effect.andThen(awaitChildExit(child))),
    })
  );
});

const spawnServer = Effect.fnUntraced(function* (state: ServerState, databaseUrl: string) {
  const log = yield* Effect.acquireRelease(
    runtimeOperation(`Could not open ${logPath}.`, () => open(logPath, "a", 0o600)),
    (log) => Effect.promise(() => log.close())
  );
  return yield* Effect.acquireRelease(
    runtimeOperation(
      "Could not launch the server.",
      () =>
        new Promise<DetachedProcess>((resolve, reject) => {
          const compiled = typeof B0WER_COMPILED !== "undefined" && B0WER_COMPILED;
          const entry = fileURLToPath(new URL("../index.ts", import.meta.url));
          const child = spawn(process.execPath, compiled ? ["__serve"] : [entry, "__serve"], {
            detached: true,
            stdio: ["ignore", log.fd, log.fd],
            cwd: dataDirectory,
            env: {
              ...process.env,
              B0WER_DATABASE_URL: databaseUrl,
              B0WER_SERVER_TOKEN: state.token,
              B0WER_INSTANCE_ID: state.instanceId,
            },
          });
          child.once("error", reject);
          child.once("spawn", () => {
            child.unref();
            resolve(child);
          });
        })
    ),
    (child, exit) => (Exit.isFailure(exit) ? stopChild(child) : Effect.void)
  );
});

const openBrowser = Effect.fnUntraced(
  function* () {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const [command, args] =
      process.platform === "darwin"
        ? (["open", [applicationUrl]] as const)
        : process.platform === "win32"
          ? (["rundll32", ["url.dll,FileProtocolHandler", applicationUrl]] as const)
          : (["xdg-open", [applicationUrl]] as const);
    const exitCode = yield* spawner.exitCode(
      ChildProcess.make(command, args, {
        stdin: "ignore",
        stdout: "ignore",
        stderr: "ignore",
      })
    );
    if (exitCode !== 0) {
      return yield* new RuntimeError({ message: "Browser launcher failed." });
    }
  },
  Effect.timeout("10 seconds"),
  Effect.catch(() =>
    Effect.logWarning(`Could not open the browser. Open ${applicationUrl} manually.`)
  )
);

export const startApplication: (options: StartOptions) => Effect.Effect<StartResult, StartupError> =
  Effect.fn("startApplication")(function* (options: StartOptions) {
    const result = yield* Effect.gen(function* () {
      yield* lifecycleLock;
      let state = yield* readJson("server.json", serverStateSchema);
      const existing = yield* getHealth(state);
      if (existing?.healthy) {
        return { url: applicationUrl, alreadyRunning: true };
      }
      if (!existing) {
        yield* assertPortAvailable;
      }
      const previousDatabaseStatus = yield* databaseStatus();
      yield* Effect.addFinalizer((exit) =>
        Exit.isFailure(exit) && previousDatabaseStatus !== "running"
          ? stopDatabase().pipe(
              Effect.catchCause((cause) =>
                Effect.logError("Could not stop Postgres after failed startup.", cause)
              )
            )
          : Effect.void
      );
      const databaseUrl = yield* startDatabase();
      let child: DetachedProcess | undefined;
      if (!existing) {
        state = { instanceId: crypto.randomUUID(), token: crypto.randomUUID() };
        yield* writeJson("server.json", state);
        child = yield* spawnServer(state, databaseUrl);
      }
      const ready = Effect.gen(function* () {
        if (child && (child.exitCode !== null || child.signalCode !== null)) {
          return yield* new ReadinessError({
            service: "server",
            message: `The server exited during startup. See ${logPath}.`,
          });
        }
        return (yield* getHealth(state))?.healthy === true;
      });
      yield* ready.pipe(
        Effect.repeat({ while: (healthy) => !healthy, schedule: Schedule.spaced("200 millis") }),
        Effect.timeoutOrElse({
          duration: "30 seconds",
          orElse: () =>
            new ReadinessError({
              service: "server",
              message: `The server did not become ready. See ${logPath}.`,
            }),
        })
      );
      return { url: applicationUrl, alreadyRunning: false };
    }).pipe(Effect.scoped);
    if (!options.headless) {
      yield* openBrowser();
    }
    return result;
  }, Effect.provide(BunServices.layer));

export const stopApplication = Effect.fn("stopApplication")(
  function* () {
    yield* lifecycleLock;
    const state = yield* readJson("server.json", serverStateSchema);
    if (state && (yield* getHealth(state))) {
      const response = yield* Effect.tryPromise({
        try: (signal) =>
          fetch(`${serverUrl}/internal/stop`, {
            method: "POST",
            headers: { authorization: `Bearer ${state.token}` },
            signal,
          }),
        catch: (cause) =>
          new RuntimeError({ message: "Could not request server shutdown.", cause }),
      }).pipe(
        Effect.timeoutOrElse({
          duration: "5 seconds",
          orElse: () =>
            new ReadinessError({
              service: "server",
              message: "The server did not accept the shutdown request.",
            }),
        })
      );
      if (!response.ok) {
        return yield* new RuntimeError({ message: "The server refused the shutdown request." });
      }
      yield* getHealth(state).pipe(
        Effect.repeat({
          while: (health) => health !== null,
          schedule: Schedule.spaced("200 millis"),
        }),
        Effect.timeoutOrElse({
          duration: "15 seconds",
          orElse: () =>
            new ReadinessError({ service: "server", message: "The server did not stop." }),
        })
      );
    }
    yield* stopDatabase();
    yield* runtimeOperation("Could not remove server state.", async () => {
      await unlink(join(dataDirectory, "server.json")).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") {
          throw error;
        }
      });
    });
  },
  Effect.scoped,
  Effect.provide(BunServices.layer)
);

export const getApplicationStatus = Effect.fn("getApplicationStatus")(function* () {
  const health = yield* getHealth(yield* readJson("server.json", serverStateSchema));
  return {
    server: health ? (health.healthy ? "running" : "unhealthy") : "stopped",
    database: yield* databaseStatus(),
    url: applicationUrl,
  };
}, Effect.provide(BunServices.layer));
