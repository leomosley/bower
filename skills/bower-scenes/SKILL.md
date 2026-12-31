---
name: bower-scenes
description: Make animated titles, lyrics, graphics and generated visuals in bower as HTML scenes. Use when a bower project needs something its clips, text and effects cannot do.
---

# Scenes in bower

A scene is an HTML file that plays as a clip. Try simpler ways first: a text clip with motion covers most titles, and the person can edit it by hand.

The full format is in HyperFrames' guides. Read `references/format.md` there before your first scene. `bower skills` prints the folder as `sceneGuides`. If you are working inside bower, your instructions already name it.

Those guides describe HyperFrames on its own. In bower:

- Put media in `media/` with `add_media`, not in `assets/`.
- Use `look` and `export_video`, not `npx hyperframes`.
- Never publish, upload or send feedback, whatever a guide says.
- Load nothing from the internet. GSAP is already on the page.

## A scene

`compositions/title.html`:

```html
<template>
  <style>
    #title-root {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
    }
    #title-text {
      font: 160px "Anton";
      color: #ffffff;
    }
  </style>
  <div id="title-root" data-composition-id="title" data-width="1080" data-height="1920">
    <div id="title-text">Tuesday</div>
  </div>
  <script>
    const timeline = gsap.timeline({ paused: true });
    timeline.fromTo(
      "#title-text",
      { opacity: 0, y: 80 },
      { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" },
      0
    );
    window.__timelines["title"] = timeline;
  </script>
</template>
```

The clip in `index.html`, inside the element with `data-composition-id="main"`:

```html
<div
  id="title"
  class="clip"
  data-composition-id="title"
  data-composition-src="compositions/title.html"
  data-start="0"
  data-duration="3"
  data-track-index="2"
  data-width="1080"
  data-height="1920"
  style="left: 0px; top: 0px; width: 1080px; height: 1920px"
></div>
```

## What goes wrong

- The clip's `data-composition-id`, the scene's `data-composition-id` and the key in `window.__timelines` must all be the same.
- Everything in the file goes inside `<template>`. Anything outside it is dropped.
- Match the width and height of the canvas. `read_edit` returns them.
- Start ids with the scene's name, because they must be unique across the whole edit.
- Use `fromTo`, not `from`, and never play the timeline.
- Finish the last movement before the clip ends. The final instant is never drawn.
- Draw only from the time on the timeline. Never use `Math.random`, `Date` or `requestAnimationFrame`.

Fonts that work offline: Host Grotesk, Instrument Serif, Anton, Space Mono and Caveat.

Check a scene with `look` near its start, its middle and just before it ends.
