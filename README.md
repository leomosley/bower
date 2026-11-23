# bower

This is a spec for a minimal application (interface undecided) designed to help partially automate the creation of youtube music playlist videos.

It's name comes from the (bowerbird)[https://en.wikipedia.org/wiki/Bowerbird], which collects and arranges colourful objects to attract a mate.

The general idea being:

- Get a collections of songs with a theme
  - Potentially sourced from pre existing playlists (source undecided, soundcloud?)
    - Data model needs to include popularity so that we can configure it to weight popular songs higher
  - Downloaded MP3s
- Put them together to make a playlist
  - FFMPEG
  - Configured length
  - System for choosing songs that transition well or creating transitions
- Add some visuals
  - Could just be a still image
  - Repeating video/gif
  - Collage / video collage
  - Time visuals to music
- Upload to youtube
  - Manual acceptance or autotmated on a cron
- Potentially leave the surface area open for an agent to be involved in these steps
  - E.g: Agent chooses name of playlist or agent chooses songs based of name

## Stack

We are going to use:

- Bun
- Typescript
- Effect
- Drizzle
- TanStack Start + React
- Tailwind CSS + shadcn/ui
- TurboRepo
- Oxlint (with my standard rule for no single line if statements, must use curly)
- Prettier

## Implementation

- A TypeScript server exposes an HTTP API and uses local Postgres in a Podman container.
- Users interact through a web UI at `http://localhost:8888`.
- Tasks keep running when clients disconnect.
- Operations return Effects; the CLI runs them. Effect manages retries, timeouts, and resource cleanup.
- `npx b0wer start` starts the services in the background and opens the browser once ready. `--headless` skips the browser.
- `npx b0wer stop` stops the services; `npx b0wer status` reports their status.
- Agents can also use a CLI that calls the same HTTP API.

## Development

Requires Bun and Podman. Podman must be running; on macOS or Windows, start a Podman machine first.

```sh
bun install
bun run build
bun run packages/b0wer/src/index.ts start --headless
bun run packages/b0wer/src/index.ts status
bun run packages/b0wer/src/index.ts stop
```

Omit `--headless` to open the browser. The server serves the TanStack Start UI and HTTP API together on port 8888.

`bun run build` creates `packages/b0wer/dist/b0wer`, a standalone executable for the current platform. Running the app needs Podman but not Bun. Music downloading additionally needs yt-dlp, FFmpeg/ffprobe, and a JavaScript runtime supported by yt-dlp, such as Deno or Bun. Cross-platform npm distribution is not set up yet.

Postgres 17 runs on an available loopback port with a persistent Podman volume. Credentials and server logs live in `$XDG_DATA_HOME/b0wer`, or `~/.local/share/b0wer`. Set `B0WER_DATA_DIR` to override this directory. `stop` preserves the database. Drizzle migrations run at server startup and are embedded in the executable.

### Testing

- `bun run test`: fast unit tests, without builds, CLI subprocesses, or Podman.
- `bun run test:cli`: CLI argument handling, lifecycle locks, and startup failure checks. No containers are started.
- `bun run test:integration`: builds the app, then runs CLI and real Postgres checks for persistence, setup validation, API responses, and startup cleanup.

During development, run only tests related to the changed behavior. Styling-only changes do not need new markup or CSS-class tests. Keep tests for nontrivial logic, error handling, filesystem safety, and data persistence. Run integration tests for server, database, or lifecycle changes, not sidebar styling. Only repeat against `B0WER_TEST_BINARY` when packaging changes, using an absolute executable path. Do not run both source and binary integration suites for ordinary feature edits.

Tests use a separate port and remove their own containers and volumes, so the application can stay running. `B0WER_PORT` overrides the application's default port of 8888. Bare `bun test` discovers all test files, including CLI tests; use `bun run test` for the fast default.

## Web UI

The TanStack Start app lives in `apps/web` and is bundled into the standalone executable, including its JavaScript, styles, and fonts. The sidebar supports playlist creation, name search, and newest/oldest sorting.

### Playlist editor

Open a playlist to edit it. Each playlist has a `/playlist/<id>` URL, so refreshing, bookmarking, and browser Back/Forward retain the selected playlist. The top-left media selector has Songs and Visuals tabs; the top-right preview plays the audio timeline against one image. The bottom timeline has audio and video tracks. There is no rendering, uploading, trimming, or drag-reordering yet.

- Search YouTube songs or playlists, or paste a YouTube track/playlist link. The search-bar toggle selects the result type, and results open in a dropdown without replacing your selection pool. Searches return up to 25 results; playlist browsing loads up to 500 songs and omits private, deleted, and currently live entries. Song rows show available YouTube artwork, with an icon fallback.
- Add individual results or all songs in a playlist to the selection pool. Importing never adds audio slots. Downloads run in the server with two workers, survive browser navigation, and recover interrupted jobs on server restart. Failed downloads can be retried.
- Append downloaded songs to the audio track in click order. Repeated songs are allowed. Removing a slot keeps the song in the selection pool.
- Playlist sidebar items show a spinner instead of their update time while downloading or saving. Download activity is read from the server and continues to show when switching playlists.
- Choose one PNG, JPEG, or WebP image under 20 MB and 50 megapixels. Replacing it updates the full-length visual track. Audio and image files are saved under the configured media location.
- Use the controls beneath the preview to play/pause, seek, navigate between songs, or mute. Tooltips show shortcuts. Space/K toggles playback; arrows seek 5 seconds; Shift+arrows changes songs; J/L seeks 10 seconds; Home/End seeks to the ends; M mutes; / focuses search; 1/2 selects the media tab. Shortcuts do not run in text inputs or dialogs.

Install a current yt-dlp release and FFmpeg on the server. Bower checks `$B0WER_DATA_DIR/tools/yt-dlp` before PATH; `B0WER_YT_DLP` overrides its executable path and `B0WER_FFPROBE` overrides ffprobe. It does not load yt-dlp configuration, plugins, or browser cookies. YouTube changes, unavailable videos, and rate limits may cause downloads to fail; bower reports these per song. Audio is downloaded and converted to MP3 for browser playback. This does not grant rights to reuse the source content.

Editor API: `GET /api/playlist/:id/editor`; `POST .../pool` accepts `{ "songs": [...] }`; `POST .../slot` accepts `{ "songId": "..." }`; `DELETE .../slot/:position` removes a slot; `POST .../retry` retries a failed song; `POST .../visual` accepts a multipart `file`; `DELETE .../visual` clears the image. `GET /api/music/search?q=...&kind=songs|playlists|playlist` discovers source media. Media is served by ID under `/api/media/audio/:id` and `/api/media/image/:id`, with audio range requests supported.

On first use, the home page asks for a media location, prefilled with `~/bower`. The `~/` prefix is fixed; existing directories on the server are suggested as you type. New directories are only created on submission. Sidebar controls remain disabled until submission. The server creates the directory, checks it is writable, and stores its absolute path in `setting`. The sidebar's settings button reopens this form. A bottom-right sidebar icon reports server connectivity. YouTube and SoundCloud setup are deferred.

`GET /api/setting` reads the location; `PUT /api/setting` validates and saves `{ "mediaLocation": "~/bower" }`. Other application endpoints return `428 SETUP_REQUIRED` until it is set. `GET /api/playlist` lists playlists; `POST /api/playlist` creates one from `{ "name": "..." }`.

`GET /api/directory?path=~/Mu` suggests matching directories, including before setup. It reads the filesystem without creating anything.

For hot reload, start b0wer first, then run `bun run --cwd apps/web dev`. The development UI runs at `http://localhost:3000` and proxies `/api` requests to the server on port 8888.
