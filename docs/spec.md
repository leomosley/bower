# bower

An agent first video editing and distribution platform.

You bring a song and some media. You, your agent, or both of you turn them into an edit. It should be as capable as TouchDesigner and as easy to use as CapCut. The app, its database and your media all stay on your machine.

It is named after the [bowerbird](https://en.wikipedia.org/wiki/Bowerbird), which collects and arranges colourful objects to attract a mate.

## What it does

### Connect an agent

Connect the agent you already use, such as Claude Code. bower does not include its own.

The agent can do anything the user can. It edits the project files directly, writes new effects, and renders frames to check its own work.

### Levels of involvement

There are three ways to create. They are not modes. They share the same project and files, and you can move between them during an edit.

1. By hand. You make the whole edit in bower, with no agent connected.
2. Together. You work with the agent inside bower and watch the edit change.
3. Headless. An outside agent or script, such as one in T3 Code, drives bower without the app being open.

Level 3 works like this:

- Outside agents use `bower` commands. An MCP server can come later. Each operation is defined once, in `apps/server/src/operations`, and shared by the commands and the agent inside bower.
- Commands talk to the one running bower server, and start it if it isn't running. `bower stop` stops it.
- A command uses the project of the current folder, or the one given with `--project`.
- `bower start-work` and `bower end-work` say when an outside agent starts and finishes. The project shows under Working, then as Ready, as it does for the agent inside bower. After 30 minutes with no commands or changes, it shows as Failed instead.
- `bower finish-project` marks a project as finished, so a daily workflow doesn't fill up Input. This never happens by itself.
- Commands print JSON and exit with 1 when they fail, so workflows can chain them. `bower help` lists them all.

A daily video from a base project looks like this:

```sh
cd "$(bower create-project 2027-01-01 --group daily-video --from base | jq -r .path)"
bower replace-media audio-1 ~/inputs/today.mp3
bower export-video
bower finish-project
```

In a copy of the source code, `bower` is `apps/server/src/cli/bower.ts`, run with Bun.

### Agent skills

The `skills` folder teaches an agent to use bower. The agent inside bower and outside agents use the same skills:

- `bower`: the commands, how a project works, and making a new video from an existing project
- `bower-music`: cutting and animating to a song, and fitting an edit to a new song
- `bower-effects`: using, animating and writing effects
- `bower-scenes`: animated titles, graphics and generated visuals
- `bower-review`: checking an edit before saying it is done

Lists that change, such as the built-in effects, come from a command instead.

bower copies its skills to the bower folder each time it starts. It replaces only its own, so a user can add more beside them. Agents find them in three ways: an `AGENTS.md` and `CLAUDE.md` in the bower folder, a `.claude/skills` link in the same folder, and `bower skills`, which prints where they are. bower writes those files only if they are missing.

### Setup

`npx b0wer@latest init` sets bower up. It is safe to run again, and running a newer version updates bower. It:

- creates the bower folder, with its projects, media and skills
- checks for FFmpeg, and offers to install it with the computer's package manager
- downloads the browser that draws videos, if there isn't one
- installs the `b0wer` command with npm, and a `bower` command that opens it. If `bower` is already another program, it asks for another name. If npm's own folder needs an administrator, it installs in `~/.local` instead

It never adds skills to an agent's global folders, such as `~/.claude/skills`, and never edits shell settings. Connecting Claude stays in the app, and the speech model downloads when it is first used.

### Media store

The store holds MP3s, MP4s and images. There are two ways to add files:

- Find files where they already are and link them, as in other video editors. The originals stay in place.
- Put files in the bower media folder and they appear in the store automatically. bower creates this folder and chooses where it lives.

### Projects

Each edit is a project, and a project lives in files on disk. The files are the only copy of the edit. bower creates the projects folder and chooses where it lives.

The database has a `projects` table that stores a reference to each project's files. It never stores the edit itself. Metadata about a project can be added to this table later.

If a project's files are moved or deleted outside bower, the project shows as missing and the user can point it to the new location.

### Project groups

A group is a folder inside the projects folder that holds projects. A project is in one group or none, and groups don't go inside other groups. Two projects in different groups can have the same name.

bower only knows a group's name and which projects are in it. The folder can hold anything else its projects share, such as instructions for agents, scripts or reference files, and bower doesn't interpret them. Schedules, webhooks and recipes belong to whatever runs the workflow.

Any project can be the starting point for another. A copy has the edit, effects, scenes and media of the original, but not its chat or exports. Replacing the file of a clip keeps the clip's timing, effects and motion. Together these make a video in the same format from a different input.

Moving a project between groups moves its folder. It can't move while something is working on it.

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

- [x] `npx b0wer@latest init` to install bower and a `bower` command to start it
- [ ] Publish `b0wer` to npm
- [x] Create official logo and colour palette
- [ ] Test speech, the file picker, and installing and signing in to Claude
- [ ] Test on macOS and Windows
- [ ] Build distribution: bring content in from platforms and publish it out, with automations
- [ ] T3 integration and agent skill architecture
  - [x] `bower` commands for outside agents, sharing operations with the agent inside bower
  - [x] Show outside agents' work in the sidebar
  - [x] Agent skills
  - [x] Project groups, copying a project and replacing a file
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
