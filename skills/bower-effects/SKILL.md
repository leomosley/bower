---
name: bower-effects
description: Use, animate and write visual effects in bower. Use when asked for a look, colour grade, glitch, texture or any effect on a video or image clip, or for a new effect in a bower project.
---

# Effects in bower

Effects work on video and image clips. They run in the order they are listed, each on the result of the one before.

`list_effects` returns every built-in effect with its settings, ranges and defaults. `list_presets` returns the ones the person saved. Look at both before you write a new effect.

## Add one

Set the clip's `effects` with `change_edit`. The list is replaced whole, so include the effects to keep:

```json
[
  {
    "_tag": "UpdateClip",
    "id": "video-1",
    "change": {
      "effects": [
        {
          "id": "glow-1",
          "effect": "glow",
          "enabled": true,
          "settings": { "amount": { "music": "bass", "from": 0.4, "to": 1.6 } }
        }
      ]
    }
  }
]
```

Number settings can be animated with keys or music. Colours are always `#rrggbb`.

When the person likes a combination and wants it again, use `save_preset`.

## Write one

Make `effects/<name>.js`, and load it in the head of `index.html` after `bower/bower.js`:

```html
<script src="effects/invert.js"></script>
```

```js
window.bower.effect({
  id: "invert",
  name: "Invert",
  settings: {
    amount: { type: "number", label: "Amount", min: 0, max: 1, step: 0.01, default: 1 },
  },
  fragment: `
    vec4 effect(vec2 p) {
      vec4 c = at(p);
      return vec4(mix(c.rgb, 1.0 - c.rgb, amount), c.a);
    }`,
});
```

Settings become controls in the editor, so give every value worth changing one:

| Type     | Fields                                        | In GLSL                          |
| -------- | --------------------------------------------- | -------------------------------- |
| `number` | `label`, `min`, `max`, `step`, `default`      | `float`                          |
| `color`  | `label`, `default` as `#rrggbb`               | `vec3`                           |
| `choice` | `label`, `options`, `default`, one of options | `float`, the index of the option |
| `toggle` | `label`, `default`                            | `float`, 0 or 1                  |

`fragment` is WebGL 1 GLSL:

- `p` runs from 0 to 1, and y points up.
- `at(p)` reads the picture, `luma(rgb)` gives brightness and `random(vec2)` gives a fixed random number.
- `size` is the clip's size in pixels, and `time` is seconds from the start of the clip.
- Loops need a constant length. Do not name a setting after a GLSL word or one of the names above.

For shapes, text or anything easier on a 2D canvas, give `draw` instead of `fragment`:

```js
draw({ source, context, width, height, time, settings, random }) {
  context.drawImage(source, 0, 0);
}
```

Frames are drawn out of order, so what you draw can depend only on the input. Never use `Math.random`, `Date` or `requestAnimationFrame`, and keep nothing between frames. In `draw`, use the `random` it is given: `random(seed, ...)` returns the same number for the same seeds.

Then check it with `look` at several moments. An effect that fails to compile leaves the picture wrong or missing.
