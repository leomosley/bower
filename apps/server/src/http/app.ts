import { BowerError, BowerRpc } from "@b0wer/contracts";
import { BunHttpServer } from "@effect/platform-bun";
import { Effect, Layer, Schema } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse, HttpStaticServer } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { BowerConfig } from "../config.ts";
import { Media, type StoredMedia } from "../media/media.ts";
import { Previews } from "../media/previews.ts";
import { Versions } from "../projects/versions.ts";
import { transcribe, transcriptText } from "../transcribe.ts";
import { onlyFrom } from "./access.ts";
import { notFound, sendFile } from "./files.ts";
import { Handlers } from "./handlers.ts";

const freeFile = (folder: string, name: string, number = 1): string => {
  const extension = extname(name);
  const suffix = number === 1 ? "" : ` ${number}`;
  const file = join(folder, `${basename(name, extension)}${suffix}${extension}`);
  return existsSync(file) ? freeFile(folder, name, number + 1) : file;
};

const saveBody = Effect.fn("saveBody")(function* (path: string) {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const source = request.source as Request;
  yield* Effect.tryPromise({
    try: () => Bun.write(path, new Response(source.body)),
    catch: () => new BowerError({ message: "The file could not be saved" }),
  });
});

const routes = Layer.unwrap(
  Effect.gen(function* () {
    const { port, devPort, mediaFolder, webFolder } = yield* BowerConfig;
    const media = yield* Media;
    const previews = yield* Previews;
    const versions = yield* Versions;
    const guard = onlyFrom([port, devPort]);

    const answer = <R>(work: Effect.Effect<HttpServerResponse.HttpServerResponse, BowerError, R>) =>
      guard(
        work.pipe(
          Effect.catch(({ message }) =>
            Effect.succeed(HttpServerResponse.jsonUnsafe({ message }, { status: 400 }))
          )
        )
      );

    const forMedia = <R>(
      send: (
        file: StoredMedia
      ) => Effect.Effect<HttpServerResponse.HttpServerResponse, BowerError, R>
    ) =>
      answer(
        Effect.gen(function* () {
          const { mediaId = "" } = yield* HttpRouter.params;
          const file = media.find(mediaId);
          return file && existsSync(file.path) ? yield* send(file) : notFound;
        })
      );

    const exportFile = Effect.gen(function* () {
      const { exportId = "" } = yield* HttpRouter.params;
      return yield* versions.get(exportId);
    });

    const upload = Effect.gen(function* () {
      const { name } = yield* HttpServerRequest.schemaSearchParams(
        Schema.Struct({ name: Schema.String })
      ).pipe(Effect.mapError(() => new BowerError({ message: "The file needs a name" })));
      const path = freeFile(mediaFolder, basename(name).replace(/^\.+/, "") || "file");
      yield* saveBody(path);
      const mediaIds = yield* media
        .add([path])
        .pipe(Effect.tapError(() => Effect.sync(() => rmSync(path, { force: true }))));
      return HttpServerResponse.jsonUnsafe({ mediaIds });
    });

    const speech = Effect.gen(function* () {
      const folder = yield* Effect.acquireRelease(
        Effect.sync(() => mkdtempSync(join(tmpdir(), "bower-voice-"))),
        (made) => Effect.sync(() => rmSync(made, { recursive: true, force: true }))
      );
      const path = join(folder, "voice.webm");
      yield* saveBody(path);
      return HttpServerResponse.jsonUnsafe({ text: transcriptText(yield* transcribe(path)) });
    }).pipe(Effect.scoped);

    const rpc = yield* RpcServer.toHttpEffectWebsocket(BowerRpc).pipe(
      Effect.provide(Layer.merge(Handlers, RpcSerialization.layerJson))
    );

    const web = existsSync(webFolder)
      ? yield* HttpStaticServer.make({ root: webFolder, index: "_shell.html", spa: true })
      : Effect.succeed(HttpServerResponse.text("Run bun run build to build the bower app first"));

    return Layer.mergeAll(
      HttpRouter.add("GET", "/rpc", guard(rpc)),
      HttpRouter.add(
        "GET",
        "/api/health",
        guard(Effect.sync(() => HttpServerResponse.jsonUnsafe({ name: "bower", pid: process.pid })))
      ),
      HttpRouter.add(
        "GET",
        "/api/media/:mediaId/thumbnail",
        forMedia((file) =>
          file.kind === "audio"
            ? Effect.succeed(notFound)
            : previews.thumbnail(file).pipe(Effect.flatMap((path) => sendFile(path)))
        )
      ),
      HttpRouter.add(
        "GET",
        "/api/media/:mediaId/strip",
        forMedia((file) =>
          file.kind === "video"
            ? previews.strip(file).pipe(Effect.flatMap((path) => sendFile(path)))
            : Effect.succeed(notFound)
        )
      ),
      HttpRouter.add(
        "GET",
        "/api/media/:mediaId/file",
        forMedia((file) => previews.playable(file).pipe(Effect.flatMap((path) => sendFile(path))))
      ),
      HttpRouter.add(
        "GET",
        "/api/exports/:exportId/file",
        answer(exportFile.pipe(Effect.flatMap(({ path }) => sendFile(path))))
      ),
      HttpRouter.add(
        "GET",
        "/api/exports/:exportId/thumbnail",
        answer(
          exportFile.pipe(
            Effect.flatMap(({ path, duration }) =>
              existsSync(path)
                ? previews
                    .thumbnail({ path, duration, kind: "video", codec: "h264" })
                    .pipe(Effect.flatMap((thumbnail) => sendFile(thumbnail)))
                : Effect.succeed(notFound)
            )
          )
        )
      ),
      HttpRouter.add("POST", "/api/upload", answer(upload)),
      HttpRouter.add("POST", "/api/speech", answer(speech)),
      HttpRouter.add("GET", "/*", guard(web))
    );
  })
);

export const AppServer = Layer.unwrap(
  Effect.gen(function* () {
    const { port } = yield* BowerConfig;
    return HttpRouter.serve(routes, { disableLogger: true, disableListenLog: true }).pipe(
      Layer.provide(
        BunHttpServer.layer({
          port,
          hostname: "127.0.0.1",
          maxRequestBodySize: 64 * 1024 ** 3,
        })
      )
    );
  })
);
