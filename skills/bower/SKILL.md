---
name: bower
description: Edit and make videos with bower, a local video editor. Use when asked to create, change, copy, look at or export a bower project, or to make a video on this computer from clips, images and music.
---

# bower

bower is a video editor that runs on this computer. Each project is a folder with one edit in it. The person can have a project open while you change it, and sees every change at once.

Read [references/project.md](references/project.md) before you change a project. It explains the files and how animation works.

## Tools and commands

Every operation has one name. Inside bower's own chat it is a tool, such as `change_edit`. Anywhere else it is a command, such as `bower change-edit`. The skills use the tool names.

With commands:

- `bower help` lists them all. `bower help change-edit` shows the options and JSON of one.
- They print JSON. A failure prints `{"error": "..."}` to stderr and exits with 1.
- They start bower if it isn't running.
- They use the project of the current folder. Use `--project` with an id, a name or `group/name` for another.
- `-` reads JSON from stdin, which avoids quoting trouble:

```sh
bower change-edit - <<'JSON'
[{ "_tag": "AddText", "text": "Tuesday", "start": 0 }]
JSON
```

If `bower` isn't found, or is another program, use `b0wer`. It does the same.

## Working from outside bower

1. `bower start-work`, so the person sees the project as Working.
2. Make the changes.
3. `bower look 0.5 4 9`, then open the images it lists.
4. `bower export-video` if a video file was asked for. It waits and returns the path.
5. `bower end-work`, or `bower end-work --failed` if it did not work out.

Run `finish-project` only when the person says the project is done.

## Making another video like one that exists

Any project can be the starting point for a new one:

```sh
bower create-project "Tuesday" --group "Daily clips" --from "Base"
cd "<the path it returned>"
bower read-edit
bower replace-media audio-1 ~/Music/new-song.mp3
```

The copy has its own edit, effects and scenes. The original stays as it was. `replace_media` keeps a clip's timing, effects and motion. If the new file is shorter, or a song has another tempo, follow the bower-music skill to fit the edit to it.

A group is only a folder of projects. It can hold an `AGENTS.md` or any other files its projects share, so look there first.

## Other skills

- bower-music: cut and animate to a song
- bower-effects: use, animate and write effects
- bower-scenes: animated titles, graphics and generated visuals
- bower-review: check an edit before you say it is done

## Rules

- Never change, move or delete the person's original files.
- Ask before you remove work they made and did not mention.
- Export only when asked.
- Load nothing from the internet in a project.
