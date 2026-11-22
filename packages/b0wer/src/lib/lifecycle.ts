import { spawn } from "node:child_process";
import { open, unlink } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { databaseStatus, startDatabase, stopDatabase } from "~/lib/podman";
import {
  applicationUrl,
  dataDirectory,
  logPath,
  readJson,
  serverUrl,
  waitUntil,
  withLifecycleLock,
  writeJson,
} from "~/lib/runtime";

declare const B0WER_COMPILED: boolean;

type ServerState = { instanceId: string; token: string };
type Health = { application: string; instanceId: string; pid: number; healthy: boolean };

async function getHealth(state: ServerState | null): Promise<Health | null> {
  if (!state) {
    return null;
  }
  try {
    const response = await fetch(`${serverUrl}/api/health`, { signal: AbortSignal.timeout(3_000) });
    const health = (await response.json()) as Health;
    return health.application === "b0wer" && health.instanceId === state.instanceId ? health : null;
  } catch {
    return null;
  }
}

async function assertPortAvailable() {
  const socket = createServer();
  await new Promise<void>((resolve, reject) => {
    socket.once("error", () =>
      reject(new Error("Port 8888 is already in use by another process."))
    );
    socket.listen(8888, "127.0.0.1", () =>
      socket.close((error) => (error ? reject(error) : resolve()))
    );
  });
}

async function openBrowser() {
  const command =
    process.platform === "darwin"
      ? ["open", applicationUrl]
      : process.platform === "win32"
        ? ["rundll32", "url.dll,FileProtocolHandler", applicationUrl]
        : ["xdg-open", applicationUrl];
  try {
    const child = Bun.spawn(command, { stdout: "ignore", stderr: "ignore", timeout: 10_000 });
    if ((await child.exited) !== 0) {
      throw new Error("Browser launcher failed");
    }
  } catch {
    console.warn(`Could not open the browser. Open ${applicationUrl} manually.`);
  }
}

export async function startApplication(headless: boolean) {
  await withLifecycleLock(async () => {
    let state = await readJson<ServerState>("server.json");
    const existing = await getHealth(state);
    if (existing?.healthy) {
      console.log(`b0wer is already running at ${applicationUrl}`);
      return;
    }
    if (!existing) {
      await assertPortAvailable();
    }
    const previousDatabaseStatus = await databaseStatus();
    let child: ReturnType<typeof spawn> | undefined;
    try {
      console.log("Starting Postgres...");
      const databaseUrl = await startDatabase();
      if (!existing) {
        state = { instanceId: crypto.randomUUID(), token: crypto.randomUUID() };
        await writeJson("server.json", state);
        const log = await open(logPath, "a", 0o600);
        try {
          const compiled = typeof B0WER_COMPILED !== "undefined" && B0WER_COMPILED;
          child = spawn(process.execPath, compiled ? ["__serve"] : [Bun.main, "__serve"], {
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
          await new Promise<void>((resolve, reject) => {
            child!.once("spawn", resolve);
            child!.once("error", reject);
          });
          child.unref();
        } finally {
          await log.close();
        }
      }
      await waitUntil(
        async () => {
          if (child && (child.exitCode !== null || child.signalCode !== null)) {
            throw new Error(`The server exited during startup. See ${logPath}.`);
          }
          return (await getHealth(state))?.healthy === true;
        },
        30_000,
        `The server did not become ready. See ${logPath}.`
      );
      console.log(`b0wer is running at ${applicationUrl}`);
      console.log(`Logs: ${logPath}`);
    } catch (error) {
      if (child && child.exitCode === null && child.signalCode === null) {
        child.kill("SIGTERM");
      }
      if (previousDatabaseStatus !== "running") {
        await stopDatabase().catch(() => undefined);
      }
      throw error;
    }
  });
  if (!headless) {
    await openBrowser();
  }
}

export async function stopApplication() {
  await withLifecycleLock(async () => {
    const state = await readJson<ServerState>("server.json");
    if (await getHealth(state)) {
      const response = await fetch(`${serverUrl}/internal/stop`, {
        method: "POST",
        headers: { authorization: `Bearer ${state!.token}` },
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) {
        throw new Error("The server refused the shutdown request.");
      }
      await waitUntil(async () => !(await getHealth(state)), 15_000, "The server did not stop.");
    }
    await stopDatabase();
    await unlink(join(dataDirectory, "server.json")).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") {
        throw error;
      }
    });
    console.log("b0wer is stopped. Database files have been preserved.");
  });
}

export async function showStatus() {
  const health = await getHealth(await readJson<ServerState>("server.json"));
  console.log(`Server: ${health ? (health.healthy ? "running" : "unhealthy") : "stopped"}`);
  console.log(`Postgres: ${await databaseStatus()}`);
  if (health?.healthy) {
    console.log(applicationUrl);
  }
}
