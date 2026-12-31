# bower

An agent first video editing and distribution platform.

You bring a song and some media. You, your agent, or both of you turn them into an edit. It should be as capable as TouchDesigner and as easy to use as CapCut. The app, its database and your media all stay on your machine.

It is named after the [bowerbird](https://en.wikipedia.org/wiki/Bowerbird), which collects and arranges colourful objects to attract a mate.

## What it does

### Connect an agent

Connect the agent you already use, such as Claude Code. bower does not include its own.

The agent can do anything the user can. It edits the project files directly, writes new effects, and renders frames to check its own work.

### Media store

The store holds MP3s, MP4s and images. There are two ways to add files:

- Find files where they already are and link them, as in other video editors. The originals stay in place.
- Put files in the bower media folder and they appear in the store automatically. bower creates this folder and chooses where it lives.

### Projects

Each edit is a project, and a project lives in files on disk. The files are the only copy of the edit. bower creates the projects folder and chooses where it lives.

The database has a `projects` table that stores a reference to each project's files. It never stores the edit itself. Metadata about a project can be added to this table later.

If a project's files are moved or deleted outside bower, the project shows as missing and the user can point it to the new location.

### Video editor

The editor is built in, and the user and the agent work on the same project files. There are no separate modes and no switching. Each sees the other's changes.

The timeline is simple by default. Deeper controls sit underneath for anyone who wants them.

### Effects

An effect changes how media looks or moves, such as redrawing a video as text characters. Every effect has named settings. The user and the agent change the same settings, and any setting can be animated or driven by the music.

### Templates

Different aspects of an edit can be saved as templates and reused. Each kind of template lives with the thing it concerns. There is no central template library or shared template abstraction.

## Scope

bower covers both editing and distribution. Editing comes first.

The first version does one thing: take a song and some media, and create an edit.

Distribution comes next. bower will integrate with platforms to bring content in and publish it out, with automations. It is not built yet and is not part of the first version.

## Todo

- [ ] Publish `b0wer` to npm, with `npx b0wer@latest init` to install it and a `bower` command to start it
- [x] Create official logo and colour palette
- [ ] Test speech, the file picker, and installing and signing in to Claude
- [ ] Test on macOS and Windows
- [ ] Build distribution: bring content in from platforms and publish it out, with automations
- [ ] T3 integration and agent skill architecture
  - [ ] The 3 levels of involvement
  - [ ] Grouped projects
  - [ ] Webhooks
  - [ ] GitHub integration?
- [ ] Templates
- [ ] www
  - [ ] Landing page
  - [ ] Donation system
  - [ ] Domain
  - [ ] Docs
- [ ] Make the repo open source ready

## Tools and libraries

- Language and runtime: TypeScript, Bun, Node (required by HyperFrames)
- Core: Effect
- Agent: Claude Agent SDK
- Video: HyperFrames, FFmpeg
- Database: SQLite, Drizzle
- Web: React, TanStack Start, TanStack Router, Vite
- UI: UI SDK, Tailwind CSS, Lucide, Host Grotesk
- Repo: Turborepo, Oxlint, Prettier, git-cliff, GitHub Actions
