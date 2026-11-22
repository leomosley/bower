import { SQL } from "bun";
import { Deferred, Effect } from "effect";
import { RuntimeError } from "~/lib/errors";
import { runtimeOperation } from "~/lib/runtime";

export const runServer = Effect.fn("runServer")(function* () {
  const databaseUrl = process.env.B0WER_DATABASE_URL;
  const token = process.env.B0WER_SERVER_TOKEN;
  const instanceId = process.env.B0WER_INSTANCE_ID;
  if (!databaseUrl || !token || !instanceId) {
    return yield* new RuntimeError({ message: "The server must be launched through b0wer start." });
  }
  const client = yield* Effect.acquireRelease(
    Effect.sync(() => new SQL(databaseUrl, { connectionTimeout: 2 })),
    (client) => Effect.promise(() => client.close({ timeout: 1 }))
  );
  yield* runtimeOperation("Could not connect to Postgres.", () => client`SELECT 1`);
  const stopping = yield* Deferred.make<void>();
  yield* Effect.acquireRelease(
    Effect.try({
      try: () =>
        Bun.serve({
          hostname: "127.0.0.1",
          port: 8888,
          async fetch(request) {
            const path = new URL(request.url).pathname;
            if (path === "/api/health" && request.method === "GET") {
              let healthy = true;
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
              setTimeout(() => Effect.runSync(Deferred.succeed(stopping, undefined)), 50);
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
        }),
      catch: (cause) => new RuntimeError({ message: "Could not listen on port 8888.", cause }),
    }),
    (server) => Effect.promise(() => server.stop(true))
  );
  yield* Effect.logInfo("b0wer listening on http://localhost:8888");
  yield* Deferred.await(stopping);
}, Effect.scoped);
