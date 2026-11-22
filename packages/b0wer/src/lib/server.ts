import { SQL } from "bun";

export async function runServer() {
  const databaseUrl = process.env.B0WER_DATABASE_URL;
  const token = process.env.B0WER_SERVER_TOKEN;
  const instanceId = process.env.B0WER_INSTANCE_ID;
  if (!databaseUrl || !token || !instanceId) {
    throw new Error("The server must be launched through b0wer start.");
  }
  const client = new SQL(databaseUrl, { connectionTimeout: 2 });
  try {
    await client`SELECT 1`;
  } catch (error) {
    await client.close();
    throw error;
  }
  let stopping = false;
  const shutdown = async () => {
    if (stopping) {
      return;
    }
    stopping = true;
    await server.stop(true);
    await client.close();
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 8888,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/api/health" && request.method === "GET") {
        let healthy = !stopping;
        try {
          await client`SELECT 1`;
        } catch {
          healthy = false;
        }
        return Response.json(
          { application: "b0wer", instanceId, pid: process.pid, healthy },
          { status: healthy ? 200 : 503 }
        );
      }
      if (path === "/internal/stop" && request.method === "POST") {
        if (request.headers.get("authorization") !== `Bearer ${token}`) {
          return new Response("Unauthorized", { status: 401 });
        }
        setTimeout(() => void shutdown(), 50);
        return Response.json({ stopping: true });
      }
      if (path === "/" && request.method === "GET") {
        return new Response(
          "<!doctype html><html><head><title>b0wer</title></head><body><h1>b0wer</h1><p>The server is running. The web UI has not been implemented yet.</p></body></html>",
          { headers: { "content-type": "text/html; charset=utf-8" } }
        );
      }
      return new Response("Not found", { status: 404 });
    },
  });
  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
  console.log(`b0wer listening on http://localhost:${server.port}`);
}
