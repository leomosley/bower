import { createHash } from "node:crypto";
import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const dataDirectory = resolve(
  process.env.B0WER_DATA_DIR ??
    join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), "b0wer")
);
export const applicationUrl = "http://localhost:8888";
export const serverUrl = "http://127.0.0.1:8888";
export const logPath = join(dataDirectory, "server.log");
const resourceId = createHash("sha256").update(dataDirectory).digest("hex").slice(0, 12);
export const containerName = `b0wer-postgres-${resourceId}`;
export const volumeName = `${containerName}-data`;

export async function prepareDirectory() {
  await mkdir(dataDirectory, { recursive: true, mode: 0o700 });
}

export async function readJson<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(join(dataDirectory, name), "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function writeJson(name: string, value: unknown) {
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
}

export async function withLifecycleLock<T>(operation: () => Promise<T>): Promise<T> {
  await prepareDirectory();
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
      return withLifecycleLock(operation);
    }
    throw new Error("Another b0wer start or stop command is running.");
  }
  try {
    await lock.writeFile(String(process.pid));
    return await operation();
  } finally {
    await lock.close();
    await unlink(path);
  }
}

export async function waitUntil(
  predicate: () => Promise<boolean>,
  timeoutMs: number,
  message: string
) {
  const deadline = Date.now() + timeoutMs;
  do {
    if (await predicate()) {
      return;
    }
    await Bun.sleep(200);
  } while (Date.now() < deadline);
  throw new Error(message);
}
