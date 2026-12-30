import { mediaFolder } from "@b0wer/composition";
import { BunHttpServer } from "@effect/platform-bun";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { BowerConfig } from "../config.ts";
import { Media } from "../media/media.ts";
import { Previews } from "../media/previews.ts";
import { Projects } from "../projects/projects.ts";
import { RuntimeFiles } from "../projects/runtime-files.ts";
import { onlyFrom } from "./access.ts";
import { notFound, sendFile } from "./files.ts";

const isInside = (folder: string, path: string): boolean => path.startsWith(`${folder}${sep}`);

const routes = Layer.unwrap(
  Effect.gen(function* () {
    const { contentPort } = yield* BowerConfig;
    const projects = yield* Projects;
    const media = yield* Media;
    const previews = yield* Previews;
    const { hyperframesScript, previewScript } = yield* RuntimeFiles;

    const page = (path: string) => {
      const html = readFileSync(path, "utf8");
      const scripts =
        '<script src="/scripts/hyperframes.js"></script><script src="/scripts/preview.js"></script>';
      return HttpServerResponse.text(
        html.includes("</head>") ? html.replace("</head>", () => `${scripts}</head>`) : html,
        { contentType: "text/html", headers: { "cache-control": "no-store" } }
      );
    };

    const projectFile = Effect.fn("projectFile")(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const { pathname } = new URL(request.url, "http://localhost");
      const [, projectId = "", ...parts] = decodeURIComponent(pathname).split("/");
      const project = yield* projects.get(projectId);
      const relativePath = parts.join("/") || "index.html";
      const path = resolve(project.path, relativePath);
      if (!isInside(project.path, path) || !existsSync(path)) {
        return notFound;
      }
      if (relativePath === "index.html") {
        return page(path);
      }
      const isMedia = isInside(join(project.path, mediaFolder), path);
      if (!isMedia && !isInside(realpathSync(project.path), realpathSync(path))) {
        return notFound;
      }
      const linked = isMedia ? media.findByLink(projectId, relativePath) : undefined;
      return yield* sendFile(linked ? yield* previews.playable(linked) : path);
    });

    const script = (code: string) =>
      HttpServerResponse.text(code, {
        contentType: "text/javascript",
        headers: { "cache-control": "no-cache" },
      });
    const guard = onlyFrom([contentPort]);

    return Layer.mergeAll(
      HttpRouter.add(
        "GET",
        "/scripts/hyperframes.js",
        guard(Effect.succeed(script(hyperframesScript)))
      ),
      HttpRouter.add("GET", "/scripts/preview.js", guard(Effect.succeed(script(previewScript)))),
      HttpRouter.add(
        "GET",
        "/*",
        guard(projectFile().pipe(Effect.catch(() => Effect.succeed(notFound))))
      )
    );
  })
);

export const ContentServer = Layer.unwrap(
  Effect.gen(function* () {
    const { contentPort } = yield* BowerConfig;
    return HttpRouter.serve(routes, { disableLogger: true, disableListenLog: true }).pipe(
      Layer.provide(BunHttpServer.layer({ port: contentPort, hostname: "127.0.0.1" }))
    );
  })
);
