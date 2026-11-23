import { join } from "node:path";
import { Effect, Schema } from "effect";
import { dataDirectory } from "~/lib/runtime";

export class MusicError extends Schema.TaggedError<MusicError>()("MusicError", {
  message: Schema.String,
  status: Schema.Number,
}) {}

export const sourceTrackSchema = Schema.Struct({
  id: Schema.String.check(Schema.isPattern(/^[\w-]{11}$/)),
  title: Schema.NonEmptyString.check(Schema.isMaxLength(500)),
  artist: Schema.NullOr(Schema.String),
  durationMs: Schema.NullOr(
    Schema.Number.check(Schema.isBetween({ minimum: 0, maximum: 86_400_000 }))
  ),
});
export type SourceTrack = typeof sourceTrackSchema.Type;

export function youtubeInput(input: string, kind: "songs" | "playlists" | "playlist") {
  const query = input.trim();
  if (!query || query.length > 500) {
    throw new MusicError({
      message: "Enter a search or YouTube link, up to 500 characters.",
      status: 400,
    });
  }
  if (/^https?:\/\//i.test(query)) {
    const url = new URL(query);
    if (
      !["youtube.com", "www.youtube.com", "music.youtube.com", "youtu.be"].includes(url.hostname) ||
      url.port ||
      url.username ||
      url.password
    ) {
      throw new MusicError({
        message: "Only YouTube track and playlist links are supported for now.",
        status: 400,
      });
    }
    const list = url.searchParams.get("list");
    if (list && /^[\w-]+$/.test(list)) {
      return `https://www.youtube.com/playlist?list=${list}`;
    }
    const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");
    if (id && /^[\w-]{11}$/.test(id) && kind !== "playlist") {
      return `https://www.youtube.com/watch?v=${id}`;
    }
    throw new MusicError({ message: "Enter a valid YouTube track or playlist link.", status: 400 });
  }
  if (kind === "playlist") {
    throw new MusicError({ message: "Enter a playlist link.", status: 400 });
  }
  return kind === "songs"
    ? `ytsearch25:${query}`
    : `https://www.youtube.com/results?${new URLSearchParams({ search_query: query, sp: "EgIQAw==" })}`;
}

export const runMediaTool = Effect.fn("runMediaTool")(function* (
  executable: string,
  args: string[],
  timeoutMs = 60_000
) {
  const child = yield* Effect.acquireRelease(
    Effect.try({
      try: () =>
        Bun.spawn([executable, ...args], {
          stdout: "pipe",
          stderr: "pipe",
          timeout: timeoutMs,
          detached: process.platform !== "win32",
        }),
      catch: () =>
        new MusicError({
          message: `Could not start ${executable}. Install yt-dlp and FFmpeg on the server.`,
          status: 503,
        }),
    }),
    (child) =>
      Effect.promise(async () => {
        if (process.platform !== "win32") {
          try {
            process.kill(-child.pid, "SIGTERM");
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ESRCH") {
              throw error;
            }
          }
        } else if (child.exitCode === null) {
          child.kill();
        }
        await child.exited;
      })
  );
  const result = yield* Effect.tryPromise({
    try: async () => {
      const [stdout, stderr, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);
      return { stdout, stderr, code };
    },
    catch: () =>
      new MusicError({ message: "Could not read the media tool response.", status: 502 }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: timeoutMs,
      orElse: () =>
        new MusicError({ message: "The media request timed out. Please try again.", status: 504 }),
    })
  );
  if (result.code !== 0) {
    return yield* new MusicError({
      message:
        result.stderr.trim().slice(-1_000) || "The media request failed or timed out. Try again.",
      status: 502,
    });
  }
  return result.stdout;
}, Effect.scoped);

export async function ytDlpPath() {
  if (process.env.B0WER_YT_DLP) {
    return process.env.B0WER_YT_DLP;
  }
  const bundled = join(dataDirectory, "tools", "yt-dlp");
  return (await Bun.file(bundled).exists()) ? bundled : "yt-dlp";
}

export const ytDlpArgs = [
  "--ignore-config",
  "--no-plugin-dirs",
  "--no-remote-components",
  "--no-warnings",
  "--js-runtimes",
  "bun",
];

type Entry = {
  live_status?: string | null;
  id?: string;
  title?: string;
  uploader?: string;
  channel?: string;
  duration?: number;
  url?: string;
  webpage_url?: string;
  _type?: string;
  ie_key?: string;
  playlist_count?: number;
};

export function sourceTrack(entry: Entry): SourceTrack | null {
  if (
    entry.live_status === "is_live" ||
    entry.live_status === "is_upcoming" ||
    !entry.id ||
    !/^[\w-]{11}$/.test(entry.id) ||
    !entry.title ||
    ["[Deleted video]", "[Private video]"].includes(entry.title)
  ) {
    return null;
  }
  return {
    id: entry.id,
    title: entry.title.slice(0, 500),
    artist: entry.channel ?? entry.uploader ?? null,
    durationMs:
      Number.isFinite(entry.duration) && entry.duration! > 0
        ? Math.min(86_400_000, Math.round(entry.duration! * 1000))
        : null,
  };
}

export const discoverMusic = Effect.fn("discoverMusic")(function* (
  input: string,
  kind: "songs" | "playlists" | "playlist"
) {
  const target = yield* Effect.try({
    try: () => youtubeInput(input, kind),
    catch: (error) =>
      error instanceof MusicError
        ? error
        : new MusicError({ message: "Invalid search.", status: 400 }),
  });
  const executable = yield* Effect.promise(ytDlpPath);
  const output = yield* runMediaTool(executable, [
    ...ytDlpArgs,
    "--flat-playlist",
    "--dump-single-json",
    "--skip-download",
    "--playlist-end",
    kind === "playlist" ? "500" : "25",
    "--",
    target,
  ]);
  const result = yield* Effect.try({
    try: () => JSON.parse(output) as Entry & { entries?: Entry[] },
    catch: () =>
      new MusicError({ message: "The music provider returned an invalid response.", status: 502 }),
  });
  const entries = result.entries ?? [result];
  const isPlaylist = target.includes("/playlist?");
  return {
    title: result.title ?? "Playlist",
    songs:
      kind === "playlists" && !isPlaylist
        ? []
        : entries.map(sourceTrack).filter((entry) => entry !== null),
    playlists:
      kind !== "playlists" || isPlaylist
        ? []
        : entries
            .filter(
              (entry) =>
                entry.id &&
                /^[\w-]+$/.test(entry.id) &&
                entry.title &&
                (entry.ie_key?.includes("Playlist") ||
                  entry._type === "playlist" ||
                  entry.url?.includes("list="))
            )
            .map((entry) => ({
              id: entry.id!,
              title: entry.title!,
              artist: entry.channel ?? entry.uploader ?? null,
              url: `https://www.youtube.com/playlist?list=${entry.id}`,
            })),
    limit: kind === "playlist" ? 500 : 25,
  };
});
