import { afterEach, expect, test } from "bun:test";
import { SQL } from "bun";
import { Effect, Schedule } from "effect";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const directories: string[] = [];
const entry = resolve(import.meta.dir, "../index.ts");
const portProbe = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
const testPort = portProbe.port!;
await portProbe.stop(true);
const serverUrl = `http://127.0.0.1:${testPort}`;
const applicationUrl = `http://localhost:${testPort}`;

async function directory() {
  const path = await mkdtemp(join(tmpdir(), "b0wer-test-"));
  directories.push(path);
  return path;
}

async function command(args: string[], env = process.env) {
  const child = Bun.spawn(args, {
    env: { ...env, B0WER_PORT: String(testPort) },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 180_000,
  });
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
    B0WER_YT_DLP: env.B0WER_YT_DLP ?? join(path, "yt-dlp-test"),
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

test("does not start services when the application port is occupied", async () => {
  const path = await directory();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: testPort,
    fetch: () => new Response("other app"),
  });
  try {
    const result = await cli(["start", "--headless"], path);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(`Port ${testPort} is already in use`);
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
        url: applicationUrl,
        alreadyRunning: true,
      });
      const status = await cli(["status"], path);
      expect(status.exitCode).toBe(0);
      expect(status.stdout).toContain("Server: running");
      expect(status.stdout).toContain("Postgres: running");
      const health = await fetch(`${serverUrl}/api/health`);
      expect(health.status).toBe(200);
      const original = (await health.json()) as { instanceId: string };
      const page = await fetch(`${serverUrl}/`);
      expect(page.status).toBe(200);
      const html = await page.text();
      expect(html).toContain("<title>bower</title>");
      expect(html).toContain('aria-label="Playlists"');
      expect(html).toContain("Loading settings...");
      const assets = Array.from(
        html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g),
        (match) => match[1]!
      );
      expect(assets.length).toBeGreaterThan(0);
      for (const asset of new Set(assets)) {
        const response = await fetch(`${serverUrl}${asset}`);
        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).not.toContain("text/html");
        expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
      }
      expect(await (await fetch(`${serverUrl}/api/setting`)).json()).toEqual({
        mediaLocation: null,
      });
      expect((await fetch(`${serverUrl}/api/playlist`)).status).toBe(428);
      await mkdir(join(path, "directory-match"));
      await writeFile(join(path, "directory-file"), "file");
      const directoryUrl = `${serverUrl}/api/directory?${new URLSearchParams({ path: `${path}/directory-` })}`;
      const suggestions = await fetch(directoryUrl);
      expect(suggestions.status).toBe(200);
      const directoryResult = (await suggestions.json()) as { directories: string[] };
      expect(directoryResult.directories.length).toBe(1);
      expect(directoryResult.directories[0]).toEndWith("/directory-match/");
      expect(
        (await fetch(directoryUrl, { headers: { origin: "https://example.org" } })).status
      ).toBe(403);
      const saveLocation = (mediaLocation: unknown, origin?: string) =>
        fetch(`${serverUrl}/api/setting`, {
          method: "PUT",
          headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
          body: JSON.stringify({ mediaLocation }),
        });
      for (const invalid of ["", "   ", "relative/path", null, 1]) {
        expect((await saveLocation(invalid)).status).toBe(400);
      }
      const mediaLocation = join(path, "media");
      expect((await saveLocation(mediaLocation, "https://example.org")).status).toBe(403);
      const filePath = join(path, "not-a-directory");
      await writeFile(filePath, "file");
      expect((await saveLocation(filePath)).status).toBe(400);
      expect(await (await fetch(`${serverUrl}/api/setting`)).json()).toEqual({
        mediaLocation: null,
      });
      const saved = await saveLocation(mediaLocation);
      expect(saved.status).toBe(200);
      expect(await saved.json()).toEqual({ mediaLocation });
      expect(await readdir(mediaLocation)).toEqual([]);
      expect((await fetch(`${serverUrl}/api/missing`)).status).toBe(404);
      expect(await (await fetch(`${serverUrl}/api/playlist`)).json()).toEqual([]);
      const created = await fetch(`${serverUrl}/api/playlist`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Morning playlist" }),
      });
      expect(created.status).toBe(201);
      const createdPlaylist = (await created.json()) as {
        id: string;
        name: string;
        updatedAt: string;
        songCount: number;
      };
      expect(createdPlaylist.name).toBe("Morning playlist");
      expect(createdPlaylist.songCount).toBe(0);
      expect(Number.isFinite(Date.parse(createdPlaylist.updatedAt))).toBe(true);
      const blankPlaylists = (await (await fetch(`${serverUrl}/api/playlist`)).json()) as {
        songCount: number;
      }[];
      expect(blankPlaylists[0]?.songCount).toBe(0);
      const unauthorized = await fetch(`${serverUrl}/internal/stop`, { method: "POST" });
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
        const [song] = await client`INSERT INTO song (title) VALUES ('Test song') RETURNING id`;
        await client`INSERT INTO playlist_slot (playlist_id, position, song_id) VALUES (${createdPlaylist.id}, 1, ${song.id}), (${createdPlaylist.id}, 2, ${song.id})`;
        await client`UPDATE playlist SET updated_at = '2026-11-20T10:00:00Z' WHERE id = ${createdPlaylist.id}`;
        const summaries = (await (await fetch(`${serverUrl}/api/playlist`)).json()) as {
          songCount: number;
          updatedAt: string;
        }[];
        expect(summaries[0]?.songCount).toBe(2);
        expect(summaries[0]?.updatedAt).toBe("2026-11-20T10:00:00.000Z");

        const editorUrl = `${serverUrl}/api/playlist/${createdPlaylist.id}/editor`;
        const imported = await fetch(`${editorUrl}/pool`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            songs: [
              { id: "fixture0001", title: "Selected track", artist: "Test", durationMs: 10000 },
              { id: "fixture0001", title: "Selected track", artist: "Test", durationMs: 10000 },
            ],
          }),
        });
        expect(imported.status).toBe(200);
        const pool = (await imported.json()) as { songs: { id: string }[]; slots: unknown[] };
        expect(pool.songs.length).toBe(1);
        expect(pool.slots.length).toBe(2);
        const selectedId = pool.songs[0]!.id;
        const append = () =>
          fetch(`${editorUrl}/slot`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ songId: selectedId }),
          });
        expect((await append()).status).toBe(409);
        await Effect.runPromise(
          Effect.tryPromise(async () => {
            const [row] = await client`SELECT download_status FROM song WHERE id = ${selectedId}`;
            if (row.download_status !== "failed") {
              throw new Error("Waiting for the test download to fail.");
            }
          }).pipe(Effect.retry(Schedule.spaced("100 millis")), Effect.timeout("5 seconds"))
        );
        const audioPath = join(path, "test-audio.mp3");
        expect(
          (
            await command([
              "ffmpeg",
              "-v",
              "error",
              "-f",
              "lavfi",
              "-i",
              "anullsrc=r=44100:cl=mono",
              "-t",
              "0.2",
              audioPath,
            ])
          ).exitCode
        ).toBe(0);
        const testTool = join(path, "yt-dlp-test");
        await writeFile(
          testTool,
          `#!/bin/sh\nwhile [ "$#" -gt 0 ]; do\n  if [ "$1" = "-o" ]; then\n    shift\n    cp '${audioPath}' "$(dirname "$1")/audio.mp3"\n    exit $?\n  fi\n  shift\ndone\nexit 1\n`
        );
        await chmod(testTool, 0o755);
        expect(
          (
            await fetch(`${editorUrl}/retry`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ songId: selectedId }),
            })
          ).status
        ).toBe(200);
        await Effect.runPromise(
          Effect.tryPromise(async () => {
            const [row] = await client`SELECT download_status FROM song WHERE id = ${selectedId}`;
            if (row.download_status !== "ready") {
              throw new Error("Waiting for the test download to finish.");
            }
          }).pipe(Effect.retry(Schedule.spaced("100 millis")), Effect.timeout("5 seconds"))
        );
        expect((await append()).status).toBe(200);
        const audio = await fetch(`${serverUrl}/api/media/audio/${selectedId}`, {
          headers: { range: "bytes=0-2" },
        });
        expect(audio.status).toBe(206);
        expect(await audio.text()).toBe("ID3");
        expect((await fetch(`${editorUrl}/slot/3`, { method: "DELETE" })).status).toBe(200);
        const afterRemoval = (await (await fetch(editorUrl)).json()) as {
          songs: unknown[];
          slots: unknown[];
        };
        expect(afterRemoval.songs.length).toBe(1);
        expect(afterRemoval.slots.length).toBe(2);
        const upload = (name: string) => {
          const body = new FormData();
          body.set(
            "file",
            new File(
              [
                Buffer.from(
                  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5ioAAAAASUVORK5CYII=",
                  "base64"
                ),
              ],
              name,
              { type: "image/png" }
            )
          );
          return fetch(`${editorUrl}/visual`, { method: "POST", body });
        };
        expect((await upload("one.png")).status).toBe(200);
        const replacement = await upload("two.png");
        expect(replacement.status).toBe(200);
        const replaced = (await replacement.json()) as { visual: { name: string; url: string } };
        expect(replaced.visual.name).toBe("two.png");
        expect(
          (await fetch(`${serverUrl}${replaced.visual.url}`)).headers.get("content-type")
        ).toBe("image/png");
        const [images] =
          await client`SELECT count(*)::int AS count FROM playlist_visual WHERE playlist_id = ${createdPlaylist.id}`;
        expect(images.count).toBe(1);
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
        url: applicationUrl,
        alreadyRunning: false,
      });
      const restarted = await fetch(`${serverUrl}/api/health`);
      expect(await (await fetch(`${serverUrl}/api/setting`)).json()).toEqual({ mediaLocation });
      expect(((await (await fetch(`${serverUrl}/api/playlist`)).json()) as unknown[]).length).toBe(
        1
      );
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
          env: { ...process.env, B0WER_DATA_DIR: path, B0WER_PORT: String(testPort) },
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
