import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, relative, sep } from "node:path";
import { Effect, Schema } from "effect";
import { resolveMediaLocation, SettingError } from "~/lib/setting";

const pathSchema = Schema.NonEmptyString.check(Schema.isPattern(/^[^\0]+$/));

export function homeRelativePath(path: string, trailingSlash = false) {
  const suffix = relative(homedir(), path).split(sep).join("/");
  return `~/${suffix}${suffix && trailingSlash ? "/" : ""}`;
}

export const listDirectories = Effect.fn("listDirectories")(function* (input: unknown) {
  const query = yield* Schema.decodeUnknownEffect(pathSchema)(input).pipe(
    Effect.mapError(
      () => new SettingError({ message: "Enter a valid directory path.", status: 400 })
    )
  );
  const resolved = resolveMediaLocation(query);
  if (!resolved) {
    return yield* new SettingError({
      message: "Use an absolute path or a path starting with ~/.",
      status: 400,
    });
  }
  const trailingSlash = query.endsWith("/") || query.endsWith(sep) || query === "~";
  const parent = trailingSlash ? resolved : dirname(resolved);
  const prefix = trailingSlash ? "" : basename(resolved);
  const path = homeRelativePath(resolved, trailingSlash);
  return yield* Effect.tryPromise({
    try: async () => {
      let entries;
      try {
        entries = await readdir(parent, { withFileTypes: true });
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "ENOENT" || code === "ENOTDIR") {
          return { path, directories: [] as string[], error: null };
        }
        if (code === "EACCES" || code === "EPERM") {
          return {
            path,
            directories: [] as string[],
            error: "No permission to read this directory.",
          };
        }
        throw error;
      }
      const candidates = entries
        .filter(
          (entry) =>
            entry.name.toLocaleLowerCase().startsWith(prefix.toLocaleLowerCase()) &&
            (entry.isDirectory() || entry.isSymbolicLink())
        )
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, 100);
      const directories = await Promise.all(
        candidates.map(async (entry) => {
          const absolute = join(parent, entry.name);
          if (entry.isSymbolicLink() && !(await stat(absolute).catch(() => null))?.isDirectory()) {
            return null;
          }
          return homeRelativePath(absolute, true);
        })
      );
      return {
        path,
        directories: directories.filter((directory) => directory !== null),
        error: null,
      };
    },
    catch: () =>
      new SettingError({ message: "Could not read directory suggestions.", status: 500 }),
  });
});

export const handleDirectoryRequest = Effect.fn("handleDirectoryRequest")(function* (
  request: Request
) {
  if (request.method !== "GET") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET" } });
  }
  const result = yield* listDirectories(new URL(request.url).searchParams.get("path") ?? "~/");
  return Response.json(result, { headers: { "cache-control": "no-store" } });
});
