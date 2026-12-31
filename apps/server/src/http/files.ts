import { Effect } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { existsSync } from "node:fs";

interface ByteRange {
  readonly start: number;
  readonly end: number;
}

export const parseRange = (header: string | undefined, size: number): ByteRange | null => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || size === 0) {
    return null;
  }
  const [, first = "", last = ""] = match;
  if (first === "" && last === "") {
    return null;
  }
  const start = first === "" ? Math.max(0, size - Number(last)) : Number(first);
  const end = first === "" || last === "" ? size - 1 : Math.min(Number(last), size - 1);
  return start <= end ? { start, end } : null;
};

export const notFound = HttpServerResponse.text("Not found", { status: 404 });

export const sendFile = Effect.fn("sendFile")(function* (path: string, cacheControl = "no-cache") {
  if (!existsSync(path)) {
    return notFound;
  }
  const { headers } = yield* HttpServerRequest.HttpServerRequest;
  const file = Bun.file(path);
  const range = parseRange(headers["range"], file.size);
  const common = {
    "content-type": file.type,
    "accept-ranges": "bytes",
    "cache-control": cacheControl,
  };
  if (!range) {
    return HttpServerResponse.raw(file, { headers: common });
  }
  return HttpServerResponse.raw(file.slice(range.start, range.end + 1), {
    status: 206,
    headers: {
      ...common,
      "content-range": `bytes ${range.start}-${range.end}/${file.size}`,
    },
  });
});
