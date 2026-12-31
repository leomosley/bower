# bower

An agent-first local application for creating edits.

You bring a song and some media. You, your agent, or both of you turn them into an edit. Everything stays on your machine.

[docs/spec.md](docs/spec.md) describes what bower does and the tools it uses. [docs/ux.html](docs/ux.html) describes how it works for the person using it.

## Run it

You need [Bun](https://bun.sh), [Node](https://nodejs.org) 22 or newer and [FFmpeg](https://ffmpeg.org). On Linux, the file picker uses `zenity` or `kdialog`.

```sh
bun install
bun run build
bun run start
```

Then open `http://localhost:4747`. The app helps you install Claude Code and sign in.

bower keeps its projects, media folder and database in `~/bower`. Set `BOWER_HOME` to use another folder and `BOWER_PORT` to use another port. It also uses the port after that one, to show your edits.

## Development

```sh
bun run dev
```

The app runs at `http://localhost:3000` and reloads as you change it.
