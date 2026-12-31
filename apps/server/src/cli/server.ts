import { BowerError, BowerRpc } from "@b0wer/contracts";
import { Effect, Layer, Option, Schema } from "effect";
import { RpcClient, RpcSerialization } from "effect/rpc";
import { Socket } from "effect/socket";
import { spawn } from "node:child_process";
import { openSync } from "node:fs";
import { join, resolve } from "node:path";
import { BowerConfig } from "../config.ts";
import type { Request } from "./arguments.ts";

const mainFile = resolve(import.meta.dir, "../main.ts");

const Health = Schema.Struct({ name: Schema.Literal("bower"), pid: Schema.Int });
const decodeHealth = Schema.decodeUnknownOption(Health);

export const findServer = Effect.fn("findServer")(function* () {
  const { port } = yield* BowerConfig;
  const answer = yield* Effect.tryPromise(async (signal) => {
    const response = await fetch(`http://localhost:${port}/api/health`, { signal });
    return (await response.json()) as unknown;
  }).pipe(
    Effect.timeout("2 seconds"),
    Effect.orElseSucceed(() => null)
  );
  return Option.getOrNull(decodeHealth(answer));
});

export const waitForServer = Effect.fn("waitForServer")(function* () {
  const { cacheFolder } = yield* BowerConfig;
  const wait: ReturnType<typeof findServer> = findServer().pipe(
    Effect.flatMap((found) =>
      found
        ? Effect.succeed(found)
        : Effect.sleep("200 millis").pipe(Effect.andThen(Effect.suspend(() => wait)))
    )
  );
  yield* wait.pipe(
    Effect.timeout("30 seconds"),
    Effect.mapError(
      () =>
        new BowerError({
          message: `bower did not start. See ${join(cacheFolder, "server.log")}`,
        })
    )
  );
});

export const ensureServer = Effect.fn("ensureServer")(function* () {
  if (yield* findServer()) {
    return;
  }
  const { cacheFolder } = yield* BowerConfig;
  yield* Effect.sync(() => {
    const log = openSync(join(cacheFolder, "server.log"), "a");
    spawn(process.execPath, [mainFile], {
      detached: true,
      stdio: ["ignore", log, log],
    }).unref();
  });
  yield* waitForServer();
});

export const stopServer = Effect.fn("stopServer")(function* () {
  const found = yield* findServer();
  if (found) {
    yield* Effect.sync(() => process.kill(found.pid, "SIGTERM"));
  }
  return found !== null;
});

export const sendRequest = Effect.fn("sendRequest")(function* (
  name: string,
  { project, input }: Request
) {
  const { port } = yield* BowerConfig;
  const socket = RpcClient.layerProtocolSocket().pipe(
    Layer.provide(Socket.layerWebSocket(`ws://localhost:${port}/rpc`)),
    Layer.provide(Socket.layerWebSocketConstructorGlobal),
    Layer.provide(RpcSerialization.layerJson)
  );
  return yield* RpcClient.make(BowerRpc).pipe(
    Effect.flatMap((client) => client.RunOperation({ name, project, input })),
    Effect.scoped,
    Effect.provide(socket)
  );
});
