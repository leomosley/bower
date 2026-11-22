import { afterEach, expect, test } from "bun:test";
import { SQL } from "bun";
import { Effect, Schedule } from "effect";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const directories: string[] = [];
const entry = resolve(import.meta.dir, "../index.ts");

async function directory() {
  const path = await mkdtemp(join(tmpdir(), "b0wer-test-"));
  directories.push(path);
  return path;
}

async function command(args: string[], env = process.env) {
  const child = Bun.spawn(args, { env, stdout: "pipe", stderr: "pipe", timeout: 180_000 });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { stdout, stderr, exitCode };
}

async function cli(args: string[], path: string, env = process.env) {
  const binary = process.env.B0WER_TEST_BINARY;
  return command(binary ? [binary, ...args] : [process.execPath, entry, ...args], {
    ...env,
    B0WER_DATA_DIR: path,
  });
}

afterEach(async () => {
  for (const path of directories.splice(0)) {
    await rm(path, { recursive: true, force: true });
  }
});

test("prints help without starting services", async () => {
  const result = await cli(["--help"], await directory());
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("start [--headless] | stop | status");
});

test("rejects unknown commands and flags", async () => {
  const path = await directory();
  for (const args of [
    ["unknown"],
    ["start", "--no-open"],
    ["stop", "extra"],
    ["status", "extra"],
  ]) {
    const result = await cli(args, path);
    expect(result.exitCode).toBe(1);
    expect(result.stderr.length).toBeGreaterThan(0);
  }
});

test("reports missing Podman without leaving a lifecycle lock", async () => {
  const path = await directory();
  const result = await cli(["start", "--headless"], path, { ...process.env, PATH: path });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("Could not run Podman");
  expect(await Bun.file(join(path, "lifecycle.lock")).exists()).toBe(false);
});

test("refuses a concurrent lifecycle command", async () => {
  const path = await directory();
  await writeFile(join(path, "lifecycle.lock"), String(process.pid));
  const result = await cli(["start", "--headless"], path);
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("Another b0wer start or stop command is running");
});

test("recovers a lifecycle lock left by a dead process", async () => {
  const path = await directory();
  await writeFile(join(path, "lifecycle.lock"), "2147483647");
  const result = await cli(["start", "--headless"], path, { ...process.env, PATH: path });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("Could not run Podman");
  expect(await Bun.file(join(path, "lifecycle.lock")).exists()).toBe(false);
});

test("does not start services when port 8888 is occupied", async () => {
  const path = await directory();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 8888,
    fetch: () => new Response("other app"),
  });
  try {
    const result = await cli(["start", "--headless"], path);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Port 8888 is already in use");
    expect(await Bun.file(join(path, "database.json")).exists()).toBe(false);
  } finally {
    await server.stop(true);
  }
});

test.skipIf(process.env.B0WER_INTEGRATION_TEST !== "1")(
  "starts and stops real Postgres and preserves data across restarts",
  async () => {
    const path = await directory();
    const suffix = createHash("sha256").update(path).digest("hex").slice(0, 12);
    const container = `b0wer-postgres-${suffix}`;
    const volume = `${container}-data`;
    const startFromApi = () =>
      command(
        [
          process.execPath,
          "--cwd",
          resolve(import.meta.dir, "../.."),
          "-e",
          'import { Effect } from "effect"; import { startApplication } from "./src/lib/lifecycle"; console.log(JSON.stringify(await Effect.runPromise(startApplication({ headless: true }))));',
        ],
        { ...process.env, B0WER_DATA_DIR: path }
      );
    try {
      const starts = await Promise.all([
        cli(["start", "--headless"], path),
        cli(["start", "--headless"], path),
      ]);
      expect(starts.some((result) => result.exitCode === 0)).toBe(true);
      const failed = starts.filter((result) => result.exitCode !== 0);
      for (const result of failed) {
        expect(result.stderr).toMatch(/lifecycle|Lifecycle|Another/);
      }
      const started = await cli(["start", "--headless"], path);
      expect(started.exitCode).toBe(0);
      expect(started.stdout).toContain("already running");
      const existingResult = await startFromApi();
      expect(existingResult.exitCode).toBe(0);
      expect(JSON.parse(existingResult.stdout)).toEqual({
        url: "http://localhost:8888",
        alreadyRunning: true,
      });
      const status = await cli(["status"], path);
      expect(status.exitCode).toBe(0);
      expect(status.stdout).toContain("Server: running");
      expect(status.stdout).toContain("Postgres: running");
      const health = await fetch("http://127.0.0.1:8888/api/health");
      expect(health.status).toBe(200);
      const original = (await health.json()) as { instanceId: string };
      const page = await fetch("http://127.0.0.1:8888/");
      expect(page.status).toBe(200);
      const html = await page.text();
      expect(html).toContain("<title>b0wer</title>");
      expect(html).toContain('aria-label="Playlists"');
      expect(html).toMatch(/<main[^>]*aria-label="Playlist editor"[^>]*><\/main>/);
      const assets = Array.from(
        html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g),
        (match) => match[1]!
      );
      expect(assets.length).toBeGreaterThan(0);
      for (const asset of new Set(assets)) {
        const response = await fetch(`http://127.0.0.1:8888${asset}`);
        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).not.toContain("text/html");
        expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
      }
      expect((await fetch("http://127.0.0.1:8888/api/missing")).status).toBe(404);
      const unauthorized = await fetch("http://127.0.0.1:8888/internal/stop", { method: "POST" });
      expect(unauthorized.status).toBe(401);

      async function connection() {
        const mapping = await command(["podman", "port", container, "5432/tcp"]);
        const port = mapping.stdout.trim().split(":").at(-1);
        const { password } = JSON.parse(await readFile(join(path, "database.json"), "utf8"));
        return new SQL(`postgres://b0wer:${password}@127.0.0.1:${port}/b0wer`);
      }
      const client = await connection();
      try {
        await client`CREATE TABLE lifecycle_smoke (value text NOT NULL)`;
        await client`INSERT INTO lifecycle_smoke VALUES ('preserved')`;
      } finally {
        await client.close();
      }
      expect((await cli(["stop"], path)).exitCode).toBe(0);
      const stopped = await cli(["status"], path);
      expect(stopped.stdout).toContain("Server: stopped");
      expect(stopped.stdout).toContain("Postgres: stopped");
      expect((await cli(["stop"], path)).exitCode).toBe(0);
      const newResult = await startFromApi();
      expect(newResult.exitCode).toBe(0);
      expect(JSON.parse(newResult.stdout)).toEqual({
        url: "http://localhost:8888",
        alreadyRunning: false,
      });
      const restarted = await fetch("http://127.0.0.1:8888/api/health");
      expect(((await restarted.json()) as { instanceId: string }).instanceId).not.toBe(
        original.instanceId
      );
      const restored = await connection();
      try {
        const rows = await restored`SELECT value FROM lifecycle_smoke`;
        expect(rows[0].value).toBe("preserved");
      } finally {
        await restored.close();
      }
      expect((await command(["podman", "stop", container])).exitCode).toBe(0);
      expect((await cli(["status"], path)).stdout).toContain("Server: unhealthy");
      expect((await cli(["stop"], path)).exitCode).toBe(0);
    } finally {
      await cli(["stop"], path);
      await command(["podman", "rm", container]);
      await command(["podman", "volume", "rm", volume]);
    }
  },
  180_000
);

test.skipIf(process.env.B0WER_INTEGRATION_TEST !== "1")(
  "rolls back failed or interrupted startup without stopping a pre-existing database",
  async () => {
    const path = await directory();
    const suffix = createHash("sha256").update(path).digest("hex").slice(0, 12);
    const container = `b0wer-postgres-${suffix}`;
    const volume = `${container}-data`;
    let starting: ReturnType<typeof Bun.spawn> | undefined;
    try {
      await mkdir(join(path, "server.log"));
      const failed = await cli(["start", "--headless"], path);
      expect(failed.exitCode).toBe(1);
      expect(failed.stderr).toContain("Could not open");
      expect((await cli(["status"], path)).stdout).toContain("Postgres: stopped");
      expect(await Bun.file(join(path, "lifecycle.lock")).exists()).toBe(false);

      expect((await command(["podman", "start", container])).exitCode).toBe(0);
      expect((await cli(["start", "--headless"], path)).exitCode).toBe(1);
      expect((await cli(["status"], path)).stdout).toContain("Postgres: running");

      await writeFile(join(path, "database.json"), JSON.stringify({ password: "wrong-password" }));
      for (const alreadyRunning of [false, true]) {
        if (!alreadyRunning) {
          expect((await command(["podman", "stop", container])).exitCode).toBe(0);
        } else {
          expect((await command(["podman", "start", container])).exitCode).toBe(0);
        }
        const args = process.env.B0WER_TEST_BINARY
          ? [process.env.B0WER_TEST_BINARY, "start", "--headless"]
          : [process.execPath, entry, "start", "--headless"];
        starting = Bun.spawn(args, {
          env: { ...process.env, B0WER_DATA_DIR: path },
          stdout: "ignore",
          stderr: "ignore",
        });
        await Effect.runPromise(
          Effect.tryPromise(async () => {
            const running = await command([
              "podman",
              "inspect",
              "--format",
              "{{.State.Running}}",
              container,
            ]);
            if (
              running.stdout.trim() !== "true" ||
              !(await Bun.file(join(path, "lifecycle.lock")).exists())
            ) {
              throw new Error("Startup has not reached the database yet.");
            }
          }).pipe(Effect.retry(Schedule.spaced("100 millis")), Effect.timeout("15 seconds"))
        );
        starting.kill("SIGTERM");
        expect(await starting.exited).not.toBe(0);
        starting = undefined;
        expect(await Bun.file(join(path, "lifecycle.lock")).exists()).toBe(false);
        const status = await cli(["status"], path);
        expect(status.stdout).toContain(`Postgres: ${alreadyRunning ? "running" : "stopped"}`);
      }
    } finally {
      if (starting) {
        starting.kill("SIGTERM");
        await starting.exited;
      }
      await cli(["stop"], path);
      await command(["podman", "rm", container]);
      await command(["podman", "volume", "rm", volume]);
    }
  },
  180_000
);
