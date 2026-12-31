import { Effect } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";

const localNames = ["localhost", "127.0.0.1"];

const localHosts = (ports: ReadonlyArray<number>): ReadonlySet<string> =>
  new Set(ports.flatMap((port) => localNames.map((name) => `${name}:${port}`)));

export const isAllowed = (
  { host, origin }: { readonly host?: string | undefined; readonly origin?: string | undefined },
  ports: ReadonlyArray<number>
): boolean => {
  const hosts = localHosts(ports);
  const isLocalHost = host !== undefined && hosts.has(host);
  const isLocalOrigin = origin === undefined || hosts.has(origin.replace(/^http:\/\//, ""));
  return isLocalHost && isLocalOrigin;
};

export const onlyFrom =
  (ports: ReadonlyArray<number>) =>
  <E, R>(handler: Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>) =>
    Effect.gen(function* () {
      const { headers } = yield* HttpServerRequest.HttpServerRequest;
      const { host, origin } = headers;
      return isAllowed({ host, origin }, ports)
        ? yield* handler
        : HttpServerResponse.text("Not allowed", { status: 403 });
    });
