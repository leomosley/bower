# bower web

TanStack Start, React, Tailwind CSS, and shadcn/ui. `~/` resolves to `src/`.

From the repository root:

```sh
bun install
bun run build
bun run packages/b0wer/src/index.ts start --headless
bun run --cwd apps/web dev
```

`b0wer start` serves this app and the HTTP API at `http://localhost:8888`. The standalone executable includes the server-rendered app and its client assets.

The hot-reloading development UI runs at `http://localhost:3000`, with `/api` requests proxied to port 8888. The home page requires a media location before enabling the sidebar. After setup, the sidebar supports creating playlists, searching by name, sorting by creation date, and opening settings. Selecting a playlist opens its media selector, audio/image preview, and two-track timeline.

Songs are imported into a selection pool and downloaded by the server before they can be appended to the audio track. Playlist search supports importing all results without placing slots. Visuals accepts one image. Playback shortcuts appear in control tooltips and ignore text inputs. Rendering and timeline reordering are not implemented.

The media input keeps `~/` fixed and suggests real directories from the server as you type. The sidebar footer shows server connectivity opposite Settings.

```sh
bun run --cwd apps/web typecheck
bun run --cwd apps/web lint
bun run --cwd apps/web test
bun run --cwd apps/web build
```
