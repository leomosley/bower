import type { Setting } from "@b0wer/contracts";
import type { RuntimeEffect } from "./shaders.ts";
import { textCharacters } from "./text-characters.ts";

const number = (
  label: string,
  [min, max, step]: readonly [number, number, number],
  start: number
): Setting => ({ type: "number", label, min, max, step, default: start });

const color = (label: string, start: string): Setting => ({ type: "color", label, default: start });

export const builtInEffects: ReadonlyArray<RuntimeEffect> = [
  textCharacters,
  {
    id: "grade",
    name: "Colour",
    settings: {
      brightness: number("Brightness", [-1, 1, 0.01], 0),
      contrast: number("Contrast", [0, 3, 0.01], 1.1),
      saturation: number("Saturation", [0, 3, 0.01], 1),
      hue: number("Hue", [-180, 180, 1], 0),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 c = at(p);
        float angle = radians(hue);
        vec3 axis = vec3(0.57735);
        vec3 turned = c.rgb * cos(angle) + cross(axis, c.rgb) * sin(angle)
          + axis * dot(axis, c.rgb) * (1.0 - cos(angle));
        vec3 graded = mix(vec3(luma(turned)), turned, saturation);
        return vec4(clamp((graded - 0.5) * contrast + 0.5 + brightness, 0.0, 1.0), c.a);
      }`,
  },
  {
    id: "duotone",
    name: "Two colours",
    settings: {
      dark: color("Dark", "#03060a"),
      light: color("Light", "#0ea5e9"),
      amount: number("Amount", [0, 1, 0.01], 1),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 c = at(p);
        return vec4(mix(c.rgb, mix(dark, light, luma(c.rgb)), amount), c.a);
      }`,
  },
  {
    id: "glow",
    name: "Glow",
    settings: {
      amount: number("Amount", [0, 3, 0.01], 0.8),
      radius: number("Radius", [1, 80, 1], 24),
      threshold: number("Threshold", [0, 1, 0.01], 0.45),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 c = at(p);
        vec3 light = vec3(0.0);
        for (int i = 0; i < 48; i++) {
          float turn = float(i) * 2.39996;
          float reach = sqrt(float(i) + 0.5) / 6.93;
          vec3 near = at(p + vec2(cos(turn), sin(turn)) * reach * radius / size).rgb;
          light += near * smoothstep(threshold, 1.0, luma(near));
        }
        return vec4(c.rgb + light / 48.0 * amount * 2.0, c.a);
      }`,
  },
  {
    id: "split",
    name: "Colour split",
    settings: {
      distance: number("Distance", [0, 120, 1], 14),
      angle: number("Angle", [0, 360, 1], 0),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec2 offset = vec2(cos(radians(angle)), sin(radians(angle))) * distance / size;
        vec4 c = at(p);
        return vec4(at(p + offset).r, c.g, at(p - offset).b, c.a);
      }`,
  },
  {
    id: "pixelate",
    name: "Pixels",
    settings: { block: number("Size", [1, 200, 1], 24) },
    fragment: `
      vec4 effect(vec2 p) {
        vec2 cell = vec2(max(block, 1.0)) / size;
        return at((floor(p / cell) + 0.5) * cell);
      }`,
  },
  {
    id: "halftone",
    name: "Dots",
    settings: {
      spacing: number("Spacing", [4, 80, 1], 14),
      angle: number("Angle", [0, 90, 1], 30),
      ink: color("Dots", "#ffffff"),
      paper: color("Background", "#000000"),
    },
    fragment: `
      vec4 effect(vec2 p) {
        float a = radians(angle);
        mat2 turn = mat2(cos(a), -sin(a), sin(a), cos(a));
        vec2 grid = turn * (p * size) / spacing;
        vec2 center = (floor(grid) + 0.5) * spacing;
        vec4 c = at((center * turn) / size);
        float radius = sqrt(luma(c.rgb)) * 0.72;
        float dotted = smoothstep(radius + 0.08, radius - 0.08, length(fract(grid) - 0.5));
        return vec4(mix(paper, ink, dotted), c.a);
      }`,
  },
  {
    id: "edges",
    name: "Outlines",
    settings: {
      strength: number("Strength", [0, 8, 0.1], 3),
      line: color("Line", "#ffffff"),
      picture: number("Picture", [0, 1, 0.01], 0),
    },
    fragment: `
      float lightAt(vec2 p) { return luma(at(p).rgb); }
      vec4 effect(vec2 p) {
        vec2 step = 1.5 / size;
        float x = lightAt(p + vec2(step.x, 0.0)) - lightAt(p - vec2(step.x, 0.0));
        float y = lightAt(p + vec2(0.0, step.y)) - lightAt(p - vec2(0.0, step.y));
        float edge = clamp(length(vec2(x, y)) * strength, 0.0, 1.0);
        vec4 c = at(p);
        return vec4(mix(c.rgb * picture, line, edge), c.a);
      }`,
  },
  {
    id: "kaleidoscope",
    name: "Kaleidoscope",
    settings: {
      segments: number("Segments", [2, 24, 1], 6),
      turn: number("Turn", [-360, 360, 1], 0),
      zoom: number("Zoom", [0.2, 4, 0.01], 1),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec2 centered = (p - 0.5) * vec2(size.x / size.y, 1.0);
        float slice = 6.28318 / max(floor(segments), 1.0);
        float a = mod(atan(centered.y, centered.x) + radians(turn), slice);
        a = abs(a - slice * 0.5);
        vec2 folded = vec2(cos(a), sin(a)) * length(centered) / zoom;
        return at(abs(fract(folded * 0.5 + 0.25) * 2.0 - 1.0));
      }`,
  },
  {
    id: "mirror",
    name: "Mirror",
    settings: {
      direction: {
        type: "choice",
        label: "Direction",
        options: ["Across", "Down", "Both"],
        default: "Across",
      },
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec2 folded = 0.5 - abs(p - 0.5);
        float across = direction == 1.0 ? p.x : folded.x;
        float down = direction == 0.0 ? p.y : 1.0 - folded.y;
        return at(vec2(across, down));
      }`,
  },
  {
    id: "wave",
    name: "Wave",
    settings: {
      height: number("Height", [0, 200, 1], 20),
      length: number("Length", [20, 1000, 1], 240),
      speed: number("Speed", [-10, 10, 0.1], 2),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec2 place = p * size;
        vec2 moved = vec2(
          sin(place.y / length * 6.28318 + time * speed),
          cos(place.x / length * 6.28318 + time * speed)
        );
        return at(p + moved * height / size);
      }`,
  },
  {
    id: "blur",
    name: "Blur",
    settings: { radius: number("Radius", [0, 120, 1], 16) },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 total = vec4(0.0);
        for (int i = 0; i < 64; i++) {
          float turn = float(i) * 2.39996;
          float reach = sqrt(float(i) + 0.5) / 8.0;
          total += at(p + vec2(cos(turn), sin(turn)) * reach * radius / size);
        }
        return total / 64.0;
      }`,
  },
  {
    id: "zoomBlur",
    name: "Zoom blur",
    settings: { amount: number("Amount", [0, 1, 0.01], 0.2) },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 total = vec4(0.0);
        for (int i = 0; i < 32; i++) {
          total += at(mix(p, vec2(0.5), float(i) / 32.0 * amount));
        }
        return total / 32.0;
      }`,
  },
  {
    id: "threshold",
    name: "Black and white",
    settings: {
      level: number("Level", [0, 1, 0.01], 0.4),
      softness: number("Softness", [0, 0.5, 0.01], 0.02),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 c = at(p);
        float light = smoothstep(level - softness - 0.001, level + softness, luma(c.rgb));
        return vec4(vec3(light), c.a);
      }`,
  },
  {
    id: "grain",
    name: "Grain",
    settings: {
      amount: number("Amount", [0, 1, 0.01], 0.18),
      grainSize: number("Size", [1, 12, 1], 2),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 c = at(p);
        float noise = random(floor(p * size / grainSize) + floor(time * 24.0) * 7.31) - 0.5;
        return vec4(c.rgb + noise * amount, c.a);
      }`,
  },
  {
    id: "tape",
    name: "Tape",
    settings: {
      wobble: number("Wobble", [0, 60, 1], 8),
      lines: number("Lines", [0, 1, 0.01], 0.3),
      bleed: number("Colour bleed", [0, 40, 1], 6),
    },
    fragment: `
      vec4 effect(vec2 p) {
        float tick = floor(time * 24.0);
        float row = floor(p.y * 120.0);
        float shift = (random(vec2(row, tick)) - 0.5) * wobble
          * step(0.86, random(vec2(tick, floor(p.y * 9.0))));
        vec2 q = p + vec2((shift + sin(p.y * 40.0 + time * 3.0) * wobble * 0.08) / size.x, 0.0);
        vec2 spread = vec2(bleed / size.x, 0.0);
        vec3 c = vec3(at(q + spread).r, at(q).g, at(q - spread).b);
        float line = 1.0 - lines * (0.5 + 0.5 * sin(p.y * size.y * 1.5708));
        return vec4(c * line, at(q).a);
      }`,
  },
  {
    id: "flash",
    name: "Flash",
    settings: {
      amount: number("Amount", [0, 1, 0.01], 0.5),
      flashColor: color("Colour", "#ffffff"),
    },
    fragment: `
      vec4 effect(vec2 p) {
        vec4 c = at(p);
        return vec4(mix(c.rgb, flashColor, amount), c.a);
      }`,
  },
  {
    id: "shake",
    name: "Shake",
    settings: {
      distance: number("Distance", [0, 200, 1], 16),
      speed: number("Speed", [1, 30, 1], 12),
    },
    fragment: `
      vec2 spot(float index) {
        return vec2(random(vec2(index, 1.7)), random(vec2(index, 9.2))) - 0.5;
      }
      vec4 effect(vec2 p) {
        float place = time * speed;
        vec2 moved = mix(spot(floor(place)), spot(floor(place) + 1.0), fract(place));
        vec2 inset = distance / size;
        return at(mix(inset, 1.0 - inset, p) + moved * inset);
      }`,
  },
];
