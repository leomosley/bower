# Contributing

## Setup

You need [Bun](https://bun.sh), [Node](https://nodejs.org) 22 or newer and [FFmpeg](https://ffmpeg.org). On Linux, the file picker uses `zenity` or `kdialog`.

```sh
bun install
bun run dev
```

The app runs at `http://localhost:3000` and reloads as you change it.

To run the built app at `http://localhost:4747` instead:

```sh
bun run build
bun run start
```

bower keeps its projects, media folder and database in `~/bower`. Set `BOWER_HOME` to use another folder and `BOWER_PORT` to use another port. It also uses the port after that one, to show your edits.

## Checks

```sh
bun run typecheck
bun run lint
bun run format:check
bun run test
bun run build
```

Follow [Conventional Commits](https://www.conventionalcommits.org).

## Package

`bun run package` builds the npm package as `dist/b0wer-<version>.tgz`. The version is the one in the root `package.json`.

Before you publish one, install it as a new user would. Publish it to a local registry such as [Verdaccio](https://www.verdaccio.org) and run `npx b0wer@latest init` with an empty home folder. npm lays out a global install differently from a local one, so test both.
