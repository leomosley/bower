# A bower project

A project is a folder, and it holds the only copy of the edit:

- `index.html` is the edit. It is a HyperFrames composition.
- `media/` holds links to the person's original files. Never change, move or delete those files.
- `effects/` holds effects written for this project. `compositions/` holds HTML scenes.
- `bower/` and `renders/` belong to bower. Do not edit them.

There are two ways to edit, and you can mix them:

1. Operations such as `read_edit` and `change_edit`, for clips, timing, text, motion, keyframes, volume and effect settings.
2. The files, for anything the operations cannot express, such as new effects, scenes and custom markup.

## Clips

Clips in `index.html` are direct children of the element with `data-composition-id`. Each has an id, `class="clip"`, `data-start`, `data-duration` and `data-track-index`. Times are in seconds.

- Visual clips use tracks 0 to 99, and higher tracks draw on top. Sound uses tracks from 100.
- Clips on one track must not overlap.
- Position and size are `left`, `top`, `width` and `height` in `style`, in canvas pixels.
- Keep ids stable, and keep every part of a clip that you were not asked to change.

## Animation

`data-motion` is JSON with `x`, `y`, `scale`, `rotation` and `opacity`. `data-effects` is a JSON list of `{id, effect, enabled, settings}`. In `change_edit` these are the clip's `motion` and `effects`.

Any number in either can be:

- a plain number
- keys: `{"keys":[{"time":0,"value":0,"ease":"out"},{"time":1,"value":1,"ease":"linear"}]}`. `time` counts from the start of the clip. `ease` is `linear`, `in`, `out`, `inOut` or `hold`, and shapes the way to the next key.
- driven by the music: `{"music":"bass","from":1,"to":1.2}`, with `level`, `bass`, `mid`, `treble` or `beat`. `beat` jumps to 1 on every beat and fades.

Prefer these over scripts, because the person can see and adjust them in the editor.
