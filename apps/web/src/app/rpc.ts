import { BowerRpc } from "@b0wer/contracts";
import { Cause, Effect, Exit, Fiber, Layer, ManagedRuntime, Schedule, Scope, Stream } from "effect";
import { RpcClient, type RpcClientError, RpcSerialization } from "effect/rpc";
import type { RpcGroup } from "effect/rpc";
import { Socket } from "effect/socket";
import { showNotice } from "./notices.ts";
import { createStore } from "./store.ts";

type Client = RpcClient.RpcClient<RpcGroup.Rpcs<typeof BowerRpc>, RpcClientError.RpcClientError>;

export const connection = createStore<"connecting" | "connected" | "lost">("connecting");

const socketUrl = (): string => {
  const { protocol, host } = window.location;
  return `${protocol === "https:" ? "wss" : "ws"}://${host}/rpc`;
};

const makeRuntime = () =>
  ManagedRuntime.make(
    RpcClient.layerProtocolSocket().pipe(
      Layer.provide(Socket.layerWebSocket(socketUrl())),
      Layer.provide(Socket.layerWebSocketConstructorGlobal),
      Layer.provide(RpcSerialization.layerJson)
    )
  );

const connect = () => {
  const runtime = makeRuntime();
  const scope = Effect.runSync(Scope.make());
  const client: Promise<Client> = runtime.runPromise(
    RpcClient.make(BowerRpc).pipe(Effect.provideService(Scope.Scope, scope))
  );
  return { runtime, client };
};

const shared: { connected: ReturnType<typeof connect> | null } = { connected: null };

const connected = () => {
  shared.connected ??= connect();
  return shared.connected;
};

const messageOf = (cause: Cause.Cause<unknown>): string => {
  const error = Cause.squash(cause);
  const isExpected = typeof error === "object" && error !== null && "_tag" in error;
  return isExpected && error._tag === "BowerError" && error instanceof Error
    ? error.message
    : "bower is not responding. Check that it is still running.";
};

export type CallResult<Value> =
  { readonly ok: true; readonly value: Value } | { readonly ok: false; readonly message: string };

export const tryCall = async <Value, Failure>(
  use: (client: Client) => Effect.Effect<Value, Failure>
): Promise<CallResult<Value>> => {
  const { runtime, client } = connected();
  const exit = await runtime.runPromiseExit(use(await client));
  return Exit.isSuccess(exit)
    ? { ok: true, value: exit.value }
    : { ok: false, message: messageOf(exit.cause) };
};

export const call = async <Value, Failure>(
  use: (client: Client) => Effect.Effect<Value, Failure>
): Promise<Value | null> => {
  const result = await tryCall(use);
  if (result.ok) {
    return result.value;
  }
  showNotice(result.message);
  return null;
};

export const listen = <Value, Failure>(
  watch: (client: Client) => Stream.Stream<Value, Failure>,
  onValue: (value: Value) => void
): (() => void) => {
  const { runtime, client } = connected();
  const fiber = runtime.runFork(
    Effect.promise(() => client).pipe(
      Effect.flatMap((ready) =>
        watch(ready).pipe(
          Stream.runForEach((value) =>
            Effect.sync(() => {
              connection.set(() => "connected");
              onValue(value);
            })
          )
        )
      ),
      Effect.andThen(Effect.fail("ended" as const)),
      Effect.tapCause(() => Effect.sync(() => connection.set(() => "lost"))),
      Effect.retry(Schedule.spaced("1 second")),
      Effect.ignore
    )
  );
  return () => {
    runtime.runFork(Fiber.interrupt(fiber));
  };
};
