import { SQL } from "bun";
import { Deferred, Effect } from "effect";
import { RuntimeError } from "~/lib/errors";
import { runtimeOperation } from "~/lib/runtime";
import { applicationUrl, serverPort } from "~/lib/runtime";
import { createDatabase } from "~/lib/db";
import { migrateDatabase } from "~/lib/db/migrate";
import { getSetting, handleSettingRequest } from "~/lib/setting";
import { handlePlaylistRequest } from "~/lib/playlist";
import { handleDirectoryRequest } from "~/lib/directory";
import { handleEditorRequest } from "~/lib/editor";
import { startDownloadWorker } from "~/lib/download";

export const runServer = Effect.fn("runServer")(function* () {
  const databaseUrl = process.env.B0WER_DATABASE_URL;
  const token = process.env.B0WER_SERVER_TOKEN;
  const instanceId = process.env.B0WER_INSTANCE_ID;
  if (!databaseUrl || !token || !instanceId) {
    return yield* new RuntimeError({ message: "The server must be launched through b0wer start." });
  }
  const { handleWebRequest } = yield* runtimeOperation(
    "Could not load the web app. Run bun run build from the repository root first.",
    () => import("~/lib/web")
  );
  const client = yield* Effect.acquireRelease(
    Effect.sync(() => new SQL(databaseUrl, { connectionTimeout: 2 })),
    (client) => Effect.promise(() => client.close({ timeout: 1 }))
  );
  yield* runtimeOperation("Could not connect to Postgres.", () => client`SELECT 1`);
  const db = createDatabase(client);
  yield* migrateDatabase(db);
  yield* startDownloadWorker(db);
  const stopping = yield* Deferred.make<void>();
  yield* Effect.acquireRelease(
    Effect.try({
      try: () =>
        Bun.serve({
          hostname: "127.0.0.1",
          port: serverPort,
          maxRequestBodySize: 21 * 1024 * 1024,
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
                { status: healthy ? 200 : 503, headers: { "cache-control": "no-store" } }
              );
            }
            if (path === "/internal/stop" && request.method === "POST") {
              if (request.headers.get("authorization") !== `Bearer ${token}`) {
                return new Response("Unauthorized", { status: 401 });
              }
              setTimeout(() => Effect.runSync(Deferred.succeed(stopping, undefined)), 50);
              return Response.json({ stopping: true });
            }
            if (path.startsWith("/api/")) {
              const hostname = new URL(request.url).hostname;
              if (hostname !== "localhost" && hostname !== "127.0.0.1") {
                return Response.json({ message: "Host not allowed." }, { status: 403 });
              }
              const origin = request.headers.get("origin");
              const allowedOrigins = new Set([
                `http://localhost:${serverPort}`,
                `http://127.0.0.1:${serverPort}`,
                "http://localhost:3000",
                "http://127.0.0.1:3000",
              ]);
              if (origin && !allowedOrigins.has(origin)) {
                return Response.json({ message: "Origin not allowed." }, { status: 403 });
              }
              const operation =
                path === "/api/setting"
                  ? handleSettingRequest(db, request)
                  : path === "/api/directory"
                    ? handleDirectoryRequest(request)
                    : getSetting(db).pipe(
                        Effect.flatMap(
                          (value): Effect.Effect<Response, { message: string; status: number }> => {
                            if (!value.mediaLocation) {
                              return Effect.succeed(
                                Response.json(
                                  {
                                    code: "SETUP_REQUIRED",
                                    message: "Choose a media location before continuing.",
                                  },
                                  { status: 428 }
                                )
                              );
                            }
                            return path === "/api/playlist"
                              ? handlePlaylistRequest(db, request)
                              : handleEditorRequest(db, request, value.mediaLocation);
                          }
                        )
                      );
              return Effect.runPromise(
                operation.pipe(
                  Effect.catch((error) =>
                    Effect.succeed(
                      Response.json({ message: error.message }, { status: error.status })
                    )
                  )
                ),
                request.method === "GET" ? { signal: request.signal } : undefined
              );
            }
            if (path.startsWith("/api/") || path.startsWith("/internal/")) {
              return new Response("Not found", { status: 404 });
            }
            return handleWebRequest(request);
          },
        }),
      catch: (cause) =>
        new RuntimeError({ message: `Could not listen on port ${serverPort}.`, cause }),
    }),
    (server) => Effect.promise(() => server.stop(true))
  );
  yield* Effect.logInfo(`b0wer listening on ${applicationUrl}`);
  yield* Deferred.await(stopping);
}, Effect.scoped);
