#!/usr/bin/env bun
import { BunRuntime } from "@effect/platform-bun";
import { Console, Effect, Layer } from "effect";
import { Chat } from "./agent/chat.ts";
import { Claude } from "./agent/claude.ts";
import { Sessions } from "./agent/sessions.ts";
import { Changes } from "./changes.ts";
import { BowerConfig } from "./config.ts";
import { Database } from "./database.ts";
import { AppServer } from "./http/app.ts";
import { ContentServer } from "./http/content.ts";
import { Operations } from "./operations/operations.ts";
import { OutsideWork } from "./operations/outside-work.ts";
import { Media } from "./media/media.ts";
import { Previews } from "./media/previews.ts";
import { Editor } from "./projects/editor.ts";
import { Exports } from "./projects/exports.ts";
import { Projects } from "./projects/projects.ts";
import { RuntimeFiles } from "./projects/runtime-files.ts";
import { Versions } from "./projects/versions.ts";
import { Settings } from "./settings.ts";
import { ShellState } from "./shell.ts";
import { installSkills } from "./skills.ts";

const Announcement = Layer.effectDiscard(
  Effect.gen(function* () {
    const { port } = yield* BowerConfig;
    yield* installSkills();
    yield* Console.log(`bower is running at http://localhost:${port}`);
  })
);

const Main = Layer.mergeAll(AppServer, ContentServer).pipe(
  Layer.provideMerge(Announcement),
  Layer.provide([ShellState.layer, Sessions.layer]),
  Layer.provide(Operations.layer),
  Layer.provide(OutsideWork.layer),
  Layer.provideMerge(Layer.mergeAll(Exports.layer, Editor.layer, Chat.layer, Claude.layer)),
  Layer.provideMerge(Layer.mergeAll(Projects.layer, Settings.layer, Previews.layer)),
  Layer.provideMerge(Layer.mergeAll(Media.layer, RuntimeFiles.layer, Versions.layer)),
  Layer.provideMerge(Layer.mergeAll(Database.layer, Changes.layer)),
  Layer.provideMerge(BowerConfig.layer)
);

Layer.launch(Main).pipe(BunRuntime.runMain);
