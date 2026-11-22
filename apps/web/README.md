# b0wer web

TanStack Start, React, Tailwind CSS, and shadcn/ui. `~/` resolves to `src/`.

From the repository root:

```sh
bun install
bun run build
bun run packages/b0wer/src/index.ts start --headless
bun run --cwd apps/web dev
```

`b0wer start` serves this app and the HTTP API at `http://localhost:8888`. The standalone executable includes the server-rendered app and its client assets.

The hot-reloading development UI runs at `http://localhost:3000`, with `/api` requests proxied to port 8888. Its sidebar checks `/api/health` and displays the connection status. Playlist endpoints are not implemented yet; the playlist list and editor pane remain empty.

```sh
bun run --cwd apps/web typecheck
bun run --cwd apps/web lint
bun run --cwd apps/web test
bun run --cwd apps/web build
```
