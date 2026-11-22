import { createHash } from "node:crypto";
import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { Effect, Schema } from "effect";
import { RuntimeError } from "~/lib/errors";

export const dataDirectory = resolve(
  process.env.B0WER_DATA_DIR ??
    join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), "b0wer")
);
export const serverPort = Schema.decodeUnknownSync(
  Schema.NumberFromString.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 65535 }))
)(process.env.B0WER_PORT ?? "8888");
export const applicationUrl = `http://localhost:${serverPort}`;
export const serverUrl = `http://127.0.0.1:${serverPort}`;
export const logPath = join(dataDirectory, "server.log");
const resourceId = createHash("sha256").update(dataDirectory).digest("hex").slice(0, 12);
export const containerName = `b0wer-postgres-${resourceId}`;
export const volumeName = `${containerName}-data`;

export const runtimeOperation = <A>(message: string, operation: () => PromiseLike<A>) =>
  Effect.tryPromise({
    try: operation,
    catch: (cause) => new RuntimeError({ message, cause }),
  });

export const readJson = Effect.fnUntraced(function* <A>(
  name: string,
  schema: Schema.Codec<A, unknown>
) {
  const text = yield* runtimeOperation(`Could not read ${name}.`, async () => {
    try {
      return await readFile(join(dataDirectory, name), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return null;
      }
      throw error;
    }
  });
  if (text === null) {
    return null;
  }
  return yield* Schema.decodeUnknownEffect(Schema.fromJsonString(schema))(text).pipe(
    Effect.mapError((cause) => new RuntimeError({ message: `Invalid ${name}.`, cause }))
  );
});

export const writeJson = (name: string, value: unknown) =>
  runtimeOperation(`Could not write ${name}.`, async () => {
    const temporary = join(dataDirectory, `${name}.${crypto.randomUUID()}.tmp`);
    try {
      await writeFile(temporary, JSON.stringify(value), { mode: 0o600 });
      await rename(temporary, join(dataDirectory, name));
    } finally {
      await unlink(temporary).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") {
          throw error;
        }
      });
    }
  }).pipe(Effect.uninterruptible);

async function openLifecycleLock() {
  await mkdir(dataDirectory, { recursive: true, mode: 0o700 });
  const path = join(dataDirectory, "lifecycle.lock");
  let lock;
  try {
    lock = await open(path, "wx", 0o600);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
      throw error;
    }
    const owner = Number(await readFile(path, "utf8"));
    if (!Number.isSafeInteger(owner) || owner <= 0) {
      throw new Error(`Lifecycle lock is incomplete. Check ${path} before removing it.`);
    }
    try {
      process.kill(owner, 0);
    } catch (ownerError) {
      if ((ownerError as NodeJS.ErrnoException).code !== "ESRCH") {
        throw ownerError;
      }
      await unlink(path);
      return openLifecycleLock();
    }
    throw new Error("Another b0wer start or stop command is running.");
  }
  try {
    await lock.writeFile(String(process.pid));
    return lock;
  } catch (error) {
    await lock.close();
    await unlink(path);
    throw error;
  }
}

export const lifecycleLock = Effect.acquireRelease(
  Effect.tryPromise({
    try: openLifecycleLock,
    catch: (cause) =>
      new RuntimeError({
        message: cause instanceof Error ? cause.message : "Could not acquire the lifecycle lock.",
        cause,
      }),
  }),
  (lock) =>
    Effect.promise(async () => {
      await lock.close();
      await unlink(join(dataDirectory, "lifecycle.lock"));
    })
);
