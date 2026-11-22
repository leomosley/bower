import { SQL } from "bun";
import {
  containerName,
  dataDirectory,
  readJson,
  volumeName,
  waitUntil,
  writeJson,
} from "~/lib/runtime";

const ownershipLabel = "app.b0wer.data-directory";
const postgresImage = "docker.io/library/postgres:17";

export async function podman(args: string[], env = process.env) {
  let child;
  try {
    child = Bun.spawn(["podman", ...args], {
      env,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 120_000,
    });
  } catch {
    throw new Error("Could not run Podman. Install it and make sure it is available on PATH.");
  }
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode };
}

async function checkedPodman(args: string[], env = process.env) {
  const result = await podman(args, env);
  if (result.exitCode !== 0) {
    throw new Error(`Podman failed: ${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

export async function databaseStatus(): Promise<"running" | "stopped" | "not created"> {
  const result = await podman(["container", "exists", containerName]);
  if (result.exitCode === 1) {
    return "not created";
  }
  if (result.exitCode !== 0) {
    throw new Error(`Cannot access Podman: ${result.stderr}`);
  }
  const label = await checkedPodman([
    "inspect",
    "--format",
    `{{index .Config.Labels "${ownershipLabel}"}}`,
    containerName,
  ]);
  if (label !== dataDirectory) {
    throw new Error(`Container ${containerName} is not owned by this b0wer installation.`);
  }
  const running = await checkedPodman(["inspect", "--format", "{{.State.Running}}", containerName]);
  return running === "true" ? "running" : "stopped";
}

export async function startDatabase() {
  const status = await databaseStatus();
  let credentials = await readJson<{ password: string }>("database.json");
  if (!credentials) {
    if (status !== "not created") {
      throw new Error("Database credentials are missing. Restore database.json before starting.");
    }
    credentials = { password: crypto.randomUUID() };
    await writeJson("database.json", credentials);
  }
  if (status === "not created") {
    const exists = await podman(["volume", "exists", volumeName]);
    if (exists.exitCode === 0) {
      const owner = await checkedPodman([
        "volume",
        "inspect",
        "--format",
        `{{index .Labels "${ownershipLabel}"}}`,
        volumeName,
      ]);
      if (owner !== dataDirectory) {
        throw new Error(`Volume ${volumeName} is not owned by this b0wer installation.`);
      }
    } else if (exists.exitCode === 1) {
      await checkedPodman([
        "volume",
        "create",
        "--label",
        `${ownershipLabel}=${dataDirectory}`,
        volumeName,
      ]);
    } else {
      throw new Error(`Cannot inspect database volume: ${exists.stderr}`);
    }
    await checkedPodman(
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
    await checkedPodman(["start", containerName]);
  }
  const mapping = await checkedPodman(["port", containerName, "5432/tcp"]);
  const port = /^127\.0\.0\.1:(\d+)$/.exec(mapping)?.[1];
  if (!port) {
    throw new Error(`Unexpected Postgres port mapping: ${mapping}`);
  }
  const url = `postgres://b0wer:${encodeURIComponent(credentials.password)}@127.0.0.1:${port}/b0wer`;
  const client = new SQL(url, { max: 1, connectionTimeout: 2 });
  try {
    await waitUntil(
      async () => {
        try {
          await client`SELECT 1`;
          return true;
        } catch {
          return false;
        }
      },
      60_000,
      `Postgres did not become ready. Check podman logs ${containerName}.`
    );
  } finally {
    await client.close();
  }
  return url;
}

export async function stopDatabase() {
  if ((await databaseStatus()) === "running") {
    await checkedPodman(["stop", "--time", "15", containerName]);
  }
}
