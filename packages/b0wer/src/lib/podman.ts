import { SQL } from "bun";
import { Effect, Schedule, Schema, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { PodmanError, ReadinessError } from "~/lib/errors";
import { containerName, dataDirectory, readJson, volumeName, writeJson } from "~/lib/runtime";

const ownershipLabel = "app.b0wer.data-directory";
const postgresImage = "docker.io/library/postgres:17";
const credentialsSchema = Schema.Struct({ password: Schema.NonEmptyString });

export type DatabaseStatus = "running" | "stopped" | "not created";

const podman = Effect.fn("podman")(
  function* (args: string[], env = process.env) {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const child = yield* spawner.spawn(ChildProcess.make("podman", args, { env, stdin: "ignore" }));
    const [stdout, stderr, exitCode] = yield* Effect.all(
      [
        child.stdout.pipe(Stream.decodeText(), Stream.mkString),
        child.stderr.pipe(Stream.decodeText(), Stream.mkString),
        child.exitCode,
      ],
      { concurrency: "unbounded" }
    );
    return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode };
  },
  Effect.scoped,
  Effect.mapError(
    (cause) =>
      new PodmanError({
        message:
          cause.reason._tag === "NotFound"
            ? "Could not run Podman. Install it and make sure it is available on PATH."
            : `Podman failed: ${cause.message}`,
        cause,
      })
  ),
  Effect.timeoutOrElse({
    duration: "2 minutes",
    orElse: () => new PodmanError({ message: "Podman did not finish within two minutes." }),
  })
);

const checkedPodman = Effect.fnUntraced(function* (args: string[], env = process.env) {
  const result = yield* podman(args, env);
  if (result.exitCode !== 0) {
    return yield* new PodmanError({ message: `Podman failed: ${result.stderr || result.stdout}` });
  }
  return result.stdout;
});

export const databaseStatus = Effect.fn("databaseStatus")(function* (): Effect.fn.Return<
  DatabaseStatus,
  PodmanError,
  ChildProcessSpawner.ChildProcessSpawner
> {
  const result = yield* podman(["container", "exists", containerName]);
  if (result.exitCode === 1) {
    return "not created";
  }
  if (result.exitCode !== 0) {
    return yield* new PodmanError({ message: `Cannot access Podman: ${result.stderr}` });
  }
  const label = yield* checkedPodman([
    "inspect",
    "--format",
    `{{index .Config.Labels "${ownershipLabel}"}}`,
    containerName,
  ]);
  if (label !== dataDirectory) {
    return yield* new PodmanError({
      message: `Container ${containerName} is not owned by this b0wer installation.`,
    });
  }
  const running = yield* checkedPodman([
    "inspect",
    "--format",
    "{{.State.Running}}",
    containerName,
  ]);
  return running === "true" ? "running" : "stopped";
});

export const startDatabase = Effect.fn("startDatabase")(function* () {
  const status = yield* databaseStatus();
  let credentials = yield* readJson("database.json", credentialsSchema);
  if (!credentials) {
    if (status !== "not created") {
      return yield* new PodmanError({
        message: "Database credentials are missing. Restore database.json before starting.",
      });
    }
    credentials = { password: crypto.randomUUID() };
    yield* writeJson("database.json", credentials);
  }
  if (status === "not created") {
    const exists = yield* podman(["volume", "exists", volumeName]);
    if (exists.exitCode === 0) {
      const owner = yield* checkedPodman([
        "volume",
        "inspect",
        "--format",
        `{{index .Labels "${ownershipLabel}"}}`,
        volumeName,
      ]);
      if (owner !== dataDirectory) {
        return yield* new PodmanError({
          message: `Volume ${volumeName} is not owned by this b0wer installation.`,
        });
      }
    } else if (exists.exitCode === 1) {
      yield* checkedPodman([
        "volume",
        "create",
        "--label",
        `${ownershipLabel}=${dataDirectory}`,
        volumeName,
      ]);
    } else {
      return yield* new PodmanError({
        message: `Cannot inspect database volume: ${exists.stderr}`,
      });
    }
    yield* checkedPodman(
      [
        "create",
        "--name",
        containerName,
        "--label",
        `${ownershipLabel}=${dataDirectory}`,
        "--publish",
        "127.0.0.1::5432",
        "--volume",
        `${volumeName}:/var/lib/postgresql/data`,
        "--env",
        "POSTGRES_USER=b0wer",
        "--env",
        "POSTGRES_DB=b0wer",
        "--env",
        "POSTGRES_PASSWORD",
        postgresImage,
      ],
      { ...process.env, POSTGRES_PASSWORD: credentials.password }
    );
  }
  if (status !== "running") {
    yield* checkedPodman(["start", containerName]);
  }
  const mapping = yield* checkedPodman(["port", containerName, "5432/tcp"]);
  const port = /^127\.0\.0\.1:(\d+)$/.exec(mapping)?.[1];
  if (!port) {
    return yield* new PodmanError({ message: `Unexpected Postgres port mapping: ${mapping}` });
  }
  const url = `postgres://b0wer:${encodeURIComponent(credentials.password)}@127.0.0.1:${port}/b0wer`;
  const client = yield* Effect.acquireRelease(
    Effect.sync(() => new SQL(url, { max: 1, connectionTimeout: 2 })),
    (client) => Effect.promise(() => client.close({ timeout: 1 }))
  );
  yield* Effect.tryPromise({
    try: () => client`SELECT 1`,
    catch: () => new ReadinessError({ service: "database", message: "Postgres is not ready." }),
  }).pipe(
    Effect.retry(Schedule.spaced("200 millis")),
    Effect.timeoutOrElse({
      duration: "1 minute",
      orElse: () =>
        new ReadinessError({
          service: "database",
          message: `Postgres did not become ready. Check podman logs ${containerName}.`,
        }),
    })
  );
  return url;
}, Effect.scoped);

export const stopDatabase = Effect.fn("stopDatabase")(function* () {
  if ((yield* databaseStatus()) === "running") {
    yield* checkedPodman(["stop", "--time", "15", containerName]);
  }
});
